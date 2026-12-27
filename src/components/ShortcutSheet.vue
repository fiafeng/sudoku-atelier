<template>
  <BottomSheet
    :visible="visible"
    title="键盘快捷键"
    subtitle="H5 桌面宽屏下可用；输入框聚焦或弹窗打开时不会触发。"
    kicker="SHORTCUTS"
    @close="$emit('close')"
  >
    <view class="shortcut-list">
      <view v-for="item in items" :key="item.keys" class="shortcut-row">
        <text class="shortcut-keys">{{ item.keys }}</text>
        <text class="shortcut-desc">{{ item.description }}</text>
      </view>
    </view>
    <text class="shortcut-note">左侧或右侧的方向键会在 9×9 棋盘内移动；输入数字时，笔记模式下写入笔记。</text>
  </BottomSheet>
</template>

<script setup>
import BottomSheet from './BottomSheet.vue';

defineProps({
  visible: Boolean,
});

defineEmits(['close']);

const items = [
  { keys: '方向键', description: '选择上下左右相邻的格子' },
  { keys: '1–9', description: '填入数字，或写入/移除候选笔记' },
  { keys: 'N', description: '切换笔记模式' },
  { keys: 'Backspace / Delete', description: '擦除当前格的数字或笔记' },
  { keys: 'Ctrl/Cmd + Z', description: '撤销' },
  { keys: 'Ctrl/Cmd + Shift + Z', description: '重做' },
  { keys: 'Ctrl/Cmd + Y', description: '重做（Windows 常用）' },
  { keys: '?', description: '打开这个快捷键面板' },
];
</script>

<style scoped>
.shortcut-list {
  overflow: hidden;
  border: 1rpx solid var(--line);
  border-radius: 16rpx;
  background: var(--panel-soft);
}

.shortcut-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
  padding: 16rpx 18rpx;
  border-bottom: 1rpx solid var(--line);
}

.shortcut-row:last-child {
  border-bottom: 0;
}

.shortcut-keys {
  flex: none;
  color: var(--ink);
  font-family: "SFMono-Regular", Consolas, "Liberation Mono", monospace;
  font-size: 20rpx;
  font-weight: 700;
}

.shortcut-desc {
  flex: 1;
  color: var(--muted);
  font-size: 20rpx;
  line-height: 1.45;
  text-align: right;
}

.shortcut-note {
  display: block;
  margin-top: 16rpx;
  color: var(--muted);
  font-size: 19rpx;
  line-height: 1.55;
}
</style>
