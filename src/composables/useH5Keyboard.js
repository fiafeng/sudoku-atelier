import { onMounted, onUnmounted } from 'vue';

const ARROW_STEPS = Object.freeze({
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
});

function isEditableTarget(target) {
  if (!target) return false;
  const tag = String(target.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable === true;
}

/**
 * H5 桌面键盘操作：方向键选格、1–9 填数、N 笔记、Backspace 擦除、
 * Ctrl/Cmd+Z 撤销、Ctrl/Cmd+Shift+Z（或 Ctrl/Cmd+Y）重做。
 * 所有浏览器监听都放在 #ifdef H5 内，App/小程序打包时会被移除。
 */
export function useH5Keyboard(options) {
  const opts = options || {};
  // #ifdef H5
  const handleKeydown = (event) => {
    if (event.defaultPrevented) return;
    if (isEditableTarget(event.target)) return;
    if (typeof opts.isBlocked === 'function' && opts.isBlocked()) return;

    const key = String(event.key || '');
    const ctrl = event.ctrlKey || event.metaKey;

    if (ctrl) {
      if (key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) opts.onRedo && opts.onRedo();
        else opts.onUndo && opts.onUndo();
      } else if (key.toLowerCase() === 'y') {
        event.preventDefault();
        opts.onRedo && opts.onRedo();
      }
      return;
    }
    if (event.altKey) return;

    if (/^[1-9]$/.test(key)) {
      event.preventDefault();
      opts.onDigit && opts.onDigit(Number(key));
      return;
    }
    if (key === 'Backspace' || key === 'Delete') {
      event.preventDefault();
      opts.onErase && opts.onErase();
      return;
    }
    if (key.toLowerCase() === 'n') {
      event.preventDefault();
      opts.onToggleNotes && opts.onToggleNotes();
      return;
    }
    if (key === '?') {
      event.preventDefault();
      opts.onShortcuts && opts.onShortcuts();
      return;
    }
    const step = ARROW_STEPS[key];
    if (step) {
      event.preventDefault();
      const selected = typeof opts.getSelected === 'function' ? opts.getSelected() : -1;
      if (!Number.isInteger(selected) || selected < 0 || selected >= 81) {
        opts.onSelect && opts.onSelect(40);
        return;
      }
      const row = Math.min(8, Math.max(0, Math.floor(selected / 9) + step[0]));
      const col = Math.min(8, Math.max(0, (selected % 9) + step[1]));
      opts.onSelect && opts.onSelect(row * 9 + col);
    }
  };
  onMounted(() => {
    window.addEventListener('keydown', handleKeydown);
  });
  onUnmounted(() => {
    window.removeEventListener('keydown', handleKeydown);
  });
  // #endif
}
