import { generatePuzzleWithRequirements } from '../core/logic-generator.js';

function handleMessage(message) {
  const data = message || {};
  try {
    const result = generatePuzzleWithRequirements(data.request || {});
    worker.postMessage({ id: data.id, result });
  } catch (error) {
    worker.postMessage({ id: data.id, error: (error && error.message) || '生成失败。' });
  }
}

if (typeof worker !== 'undefined' && worker && typeof worker.onMessage === 'function') {
  worker.onMessage(handleMessage);
}
