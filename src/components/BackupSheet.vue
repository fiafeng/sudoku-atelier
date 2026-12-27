<template>
  <BottomSheet
    :visible="visible"
    title="数据备份与恢复"
    subtitle="题库、战绩、每日一题和当前对局都在本机，建议定期备份。"
    kicker="BACKUP"
    @close="$emit('close')"
  >
    <view class="backup-summary">
      <view v-for="item in summary" :key="item.label" class="backup-summary-row">
        <text class="backup-summary-label">{{ item.label }}</text>
        <text class="backup-summary-value">{{ item.value }}</text>
      </view>
    </view>

    <view class="backup-section">
      <text class="backup-title">导出全部数据</text>
      <text class="backup-copy">包含当前对局、题库、战绩、每日进度和偏好设置，文件格式为 JSON。</text>
      <view class="backup-actions">
        <view v-if="canDownload" class="backup-button" hover-class="is-pressed" @tap="$emit('export', 'download')">下载备份文件</view>
        <view class="backup-secondary" hover-class="is-pressed" @tap="$emit('export', 'copy')">复制备份 JSON</view>
      </view>
    </view>

    <view class="backup-section">
      <view class="backup-title-row">
        <text class="backup-title">恢复备份</text>
        <text class="backup-paste" hover-class="is-pressed" @tap="pasteText">粘贴</text>
      </view>
      <text class="backup-warning">恢复会用备份覆盖当前全部数据，且不能撤销。确定要恢复时再继续。</text>
      <textarea
        v-model="restoreText"
        class="backup-textarea"
        :maxlength="-1"
        placeholder="粘贴导出的完整备份 JSON"
        auto-height
      />
      <view
        class="backup-button"
        :class="{ 'is-disabled': !restoreText.trim() }"
        hover-class="is-pressed"
        @tap="submitRestore"
      >恢复备份</view>
    </view>
  </BottomSheet>
</template>

<script setup>
import { ref, watch } from 'vue';
import BottomSheet from './BottomSheet.vue';

const props = defineProps({
  visible: Boolean,
  summary: { type: Array, default: () => [] },
  canDownload: Boolean,
});

const emit = defineEmits(['close', 'export', 'restore']);
const restoreText = ref('');

watch(() => props.visible, (visible) => {
  if (visible) restoreText.value = '';
});

function pasteText() {
  uni.getClipboardData({
    success: (result) => {
      if (result && typeof result.data === 'string') restoreText.value = result.data;
    },
    fail: () => {
      uni.showToast({ title: '没有读取到剪贴板内容。', icon: 'none' });
    },
  });
}

function submitRestore() {
  const text = restoreText.value.trim();
  if (!text) return;
  emit('restore', text);
}
</script>

<style scoped>
.backup-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}

.backup-summary-row {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  padding: 14rpx 16rpx;
  border: 1rpx solid var(--line);
  border-radius: 14rpx;
  background: var(--panel-soft);
}

.backup-summary-label {
  color: var(--muted);
  font-size: 19rpx;
}

.backup-summary-value {
  color: var(--ink);
  font-size: 23rpx;
  font-weight: 800;
}

.backup-section {
  margin-top: 24rpx;
  padding: 18rpx;
  border: 1rpx solid var(--line);
  border-radius: 16rpx;
  background: var(--panel-soft);
}

.backup-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.backup-title {
  display: block;
  color: var(--ink);
  font-size: 25rpx;
  font-weight: 800;
}

.backup-paste {
  color: var(--teal-deep);
  font-size: 20rpx;
  font-weight: 700;
}

.backup-copy,
.backup-warning {
  display: block;
  margin-top: 8rpx;
  color: var(--muted);
  font-size: 20rpx;
  line-height: 1.55;
}

.backup-warning {
  color: var(--warning);
}

.backup-actions {
  display: flex;
  flex-direction: column;
  gap: 10rpx;
  margin-top: 16rpx;
}

.backup-button,
.backup-secondary {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 70rpx;
  padding: 0 18rpx;
  border: 1rpx solid transparent;
  border-radius: 14rpx;
  color: #fffaf3;
  font-size: 22rpx;
  font-weight: 800;
  background: var(--accent);
}

.backup-secondary {
  color: var(--ink-soft);
  border-color: var(--line);
  background: var(--panel-strong);
}

.backup-button.is-disabled {
  opacity: 0.36;
}

.backup-textarea {
  display: block;
  width: 100%;
  min-height: 180rpx;
  box-sizing: border-box;
  margin-top: 12rpx;
  padding: 14rpx;
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  color: var(--ink);
  font-size: 19rpx;
  line-height: 1.45;
  background: var(--panel-strong);
}
</style>
