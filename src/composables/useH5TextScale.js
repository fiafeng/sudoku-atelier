import { onMounted, onUnmounted, watch } from 'vue';

/**
 * H5 的 rpx 会被编译成 rem，因此调整根字号可以整体放大文字与间距。
 * 监听根节点 font-size 变化，在 uni-app 因窗口尺寸重新计算基准时重新套用缩放。
 */
export function useH5TextScale(isEnabled, scale = 1.15) {
  // #ifdef H5
  const root = document.documentElement;
  let basePx = 0;
  let appliedPx = null;
  let mounted = false;
  let observer = null;

  function enabled() {
    return Boolean(typeof isEnabled === 'function' ? isEnabled() : isEnabled.value);
  }

  function currentFontSize() {
    const computed = parseFloat(getComputedStyle(root).fontSize);
    return Number.isFinite(computed) && computed > 0 ? computed : 16;
  }

  function apply() {
    if (!mounted) return;
    const current = currentFontSize();
    if (!enabled()) {
      if (appliedPx !== null && Math.abs(current - appliedPx) < 0.01) {
        root.style.fontSize = `${basePx}px`;
      }
      appliedPx = null;
      return;
    }
    if (appliedPx !== null && Math.abs(current - appliedPx) < 0.01) {
      basePx = appliedPx / scale;
    } else {
      basePx = current;
    }
    appliedPx = basePx * scale;
    root.style.fontSize = `${appliedPx}px`;
  }

  const onStyleMutation = () => {
    if (!mounted || !enabled()) return;
    const current = currentFontSize();
    if (appliedPx !== null && Math.abs(current - appliedPx) < 0.01) return;
    basePx = current;
    appliedPx = basePx * scale;
    root.style.fontSize = `${appliedPx}px`;
  };

  onMounted(() => {
    mounted = true;
    basePx = currentFontSize();
    observer = new MutationObserver(onStyleMutation);
    observer.observe(root, { attributes: true, attributeFilter: ['style'] });
    apply();
  });

  onUnmounted(() => {
    if (observer) observer.disconnect();
    if (appliedPx !== null) {
      const current = currentFontSize();
      if (Math.abs(current - appliedPx) < 0.01) root.style.fontSize = `${basePx}px`;
    }
  });

  watch(() => enabled(), apply, { flush: 'post' });
  // #endif
}
