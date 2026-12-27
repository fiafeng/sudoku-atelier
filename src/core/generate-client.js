import { generatePuzzleWithRequirements } from './logic-generator.js';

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

// #ifdef MP-WEIXIN
let mpWorker = null;
let mpWorkerFailed = false;
let mpSequence = 0;
const mpPending = new Map();

function mpFailPending(message) {
  const failure = new Error(message);
  failure.workerUnavailable = true;
  for (const request of mpPending.values()) request.reject(failure);
  mpPending.clear();
}

function ensureMpWorker() {
  if (mpWorker) return mpWorker;
  if (mpWorkerFailed || typeof wx === 'undefined' || typeof wx.createWorker !== 'function') return null;
  try {
    const created = wx.createWorker('workers/generate-worker.js', { useExperimentalWorker: true });
    if (!created) {
      mpWorkerFailed = true;
      return null;
    }
    created.onMessage((message) => {
      const data = message || {};
      const request = mpPending.get(data.id);
      if (!request) return;
      mpPending.delete(data.id);
      if (data.error) request.reject(new Error(data.error));
      else request.resolve(data.result);
    });
    if (typeof created.onProcessKilled === 'function') {
      created.onProcessKilled(() => {
        mpWorker = null;
        mpFailPending('生成线程被系统回收。');
      });
    }
    mpWorker = created;
    return created;
  } catch (error) {
    mpWorkerFailed = true;
    mpWorker = null;
    return null;
  }
}

function generatePuzzleAsyncMp(request) {
  const activeWorker = ensureMpWorker();
  if (!activeWorker) {
    return Promise.resolve().then(() => generatePuzzleWithRequirements(request));
  }
  const id = ++mpSequence;
  return new Promise((resolve, reject) => {
    mpPending.set(id, { resolve, reject });
    try {
      activeWorker.postMessage({ id, request });
    } catch (error) {
      mpPending.delete(id);
      reject(error);
    }
  }).catch((error) => {
    if (error && error.workerUnavailable) {
      return Promise.resolve().then(() => generatePuzzleWithRequirements(request));
    }
    throw error;
  });
}
// #endif

export function generatePuzzleAsync(request) {
  // #ifdef MP-WEIXIN
  return generatePuzzleAsyncMp(request);
  // #endif
  // #ifndef MP-WEIXIN
  const activeWorker = ensureWorker();
  if (!activeWorker) {
    return Promise.resolve().then(() => generatePuzzleWithRequirements(request));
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
      return Promise.resolve().then(() => generatePuzzleWithRequirements(request));
    }
    throw error;
  });
  // #endif
}
