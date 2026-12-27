import { generatePuzzleWithRequirements } from '../core/logic-generator.js';

self.onmessage = (event) => {
  const message = event.data || {};
  try {
    const result = generatePuzzleWithRequirements(message.request || {});
    self.postMessage({ id: message.id, result });
  } catch (error) {
    self.postMessage({
      id: message.id,
      error: error && error.message ? error.message : '生成失败，请重试。',
    });
  }
};
