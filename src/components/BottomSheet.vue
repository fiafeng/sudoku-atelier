<template>
  <view v-if="visible" class="sheet-root">
    <view class="sheet-mask" @tap="emitClose" @touchmove.stop.prevent></view>
    <view class="sheet-panel" @tap.stop>
      <view class="sheet-head">
        <view class="sheet-heading">
          <text v-if="kicker" class="sheet-kicker">{{ kicker }}</text>
          <text class="sheet-title">{{ title }}</text>
          <text v-if="subtitle" class="sheet-subtitle">{{ subtitle }}</text>
        </view>
        <view class="sheet-close" hover-class="is-pressed" @tap="emitClose">×</view>
      </view>
      <scroll-view class="sheet-scroll" scroll-y>
        <view class="sheet-content">
          <slot></slot>
        </view>
      </scroll-view>
      <view v-if="footer" class="sheet-footer">
        <slot name="footer"></slot>
      </view>
    </view>
  </view>
</template>

<script setup>
defineProps({
  visible: Boolean,
  title: { type: String, default: '' },
  subtitle: { type: String, default: '' },
  kicker: { type: String, default: '' },
  footer: Boolean,
});

const emit = defineEmits(['close']);
function emitClose() {
  emit('close');
}
</script>

<style scoped>
.sheet-root {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 900;
}

.sheet-mask {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background: rgba(12, 16, 18, 0.54);
}

.sheet-panel {
  position: absolute;
  bottom: 0;
  left: 50%;
  width: 100%;
  max-width: 520px;
  max-height: 90vh;
  overflow: hidden;
  border-radius: 30rpx 30rpx 0 0;
  background: var(--panel);
  color: var(--ink);
  box-shadow: 0 -18rpx 60rpx rgba(0, 0, 0, 0.22);
  transform: translateX(-50%);
}

.sheet-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20rpx;
  padding: 30rpx 30rpx 12rpx;
}

.sheet-heading {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.sheet-kicker {
  color: var(--accent);
  font-size: 20rpx;
  font-weight: 800;
  letter-spacing: 3rpx;
  line-height: 1.4;
}

.sheet-title {
  margin-top: 4rpx;
  color: var(--ink);
  font-size: 40rpx;
  font-weight: 800;
  line-height: 1.25;
}

.sheet-subtitle {
  margin-top: 8rpx;
  color: var(--muted);
  font-size: 23rpx;
  line-height: 1.55;
}

.sheet-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 54rpx;
  height: 54rpx;
  flex: none;
  border: 1rpx solid var(--line);
  border-radius: 50%;
  color: var(--ink-soft);
  font-size: 42rpx;
  line-height: 1;
}

.sheet-scroll {
  max-height: 66vh;
}

.sheet-content {
  padding: 12rpx 30rpx 34rpx;
}

.sheet-footer {
  padding: 18rpx 30rpx calc(24rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--line);
  background: var(--panel);
}

/* H5 宽屏使用居中对话框；手机端保持底部抽屉。 */
@media (min-width: 768px) {
  .sheet-root {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 28px;
    box-sizing: border-box;
  }

  .sheet-panel {
    position: relative;
    top: auto;
    right: auto;
    bottom: auto;
    left: auto;
    width: 100%;
    max-width: 520px;
    max-height: 86vh;
    border-radius: 26px;
    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.28);
    transform: none;
  }

  .sheet-scroll {
    max-height: 60vh;
  }
}
</style>
