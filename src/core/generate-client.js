import * as Game from './game-api.js';

let worker = null;
let workerFailed = false;
let sequence = 0;
const pending = new Map();

function failPending(message) {
  const failure = new Error(message);
  failure.workerUnavailable = true;
  for (const request of pending.values()) request.reject(failure);
  pending.clear();
}

function ensureWorker() {
  if (worker) return worker;
  if (workerFailed || typeof Worker === 'undefined') return null;
  try {
    worker = new Worker(new URL('../workers/generate-worker.js', import.meta.url), { type: 'module' });
    worker.addEventListener('message', (event) => {
      const message = event.data || {};
      const request = pending.get(message.id);
      if (!request) return;
      pending.delete(message.id);
      if (message.error) request.reject(new Error(message.error));
      else request.resolve(message.result);
    });
    worker.addEventListener('error', () => {
      workerFailed = true;
      const failedWorker = worker;
      worker = null;
      try {
        failedWorker && failedWorker.terminate();
      } catch (error) {
        // The worker may already be gone.
      }
      failPending('生成线程加载失败。');
    });
    worker.addEventListener('messageerror', () => {
      workerFailed = true;
      const failedWorker = worker;
      worker = null;
      try {
        failedWorker && failedWorker.terminate();
      } catch (error) {
        // The worker may already be gone.
      }
      failPending('生成线程返回了无法读取的数据。');
    });
    return worker;
  } catch (error) {
    workerFailed = true;
    worker = null;
    return null;
  }
}

export function generatePuzzleAsync(request) {
  const activeWorker = ensureWorker();
  if (!activeWorker) {
    return Promise.resolve().then(() => Game.generatePuzzle(request));
  }
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    try {
      activeWorker.postMessage({ id, request });
    } catch (error) {
      pending.delete(id);
      reject(error);
    }
  }).catch((error) => {
    if (error && error.workerUnavailable) {
      return Promise.resolve().then(() => Game.generatePuzzle(request));
    }
    throw error;
  });
}
