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
        <view v-if="fileExportSupported" class="backup-button" hover-class="is-pressed" @tap="$emit('export', 'file')">{{ fileExportLabel }}</view>
        <view class="backup-secondary" hover-class="is-pressed" @tap="$emit('export', 'copy')">复制备份 JSON</view>
      </view>
    </view>

    <view class="backup-section">
      <text class="backup-title">恢复前安全快照</text>
      <text v-if="safety" class="backup-copy">
        最近快照：{{ safety.exportedLabel }}。题库 {{ safety.summary.libraryCount }} 局、完成 {{ safety.summary.solved }} 局、每日 {{ safety.summary.dailyCount }} 天。
      </text>
      <text v-else class="backup-copy">每次恢复备份前会自动保存当前数据，误恢复时可以再回到这里找回。</text>
      <text v-if="safety && safety.summary.hasGame" class="backup-copy">快照中包含当前对局；如需完整保留，请直接使用“恢复安全快照”。</text>
      <view
        v-if="safety"
        class="backup-secondary safety-restore-button"
        hover-class="is-pressed"
        @tap="$emit('restore-safety')"
      >恢复安全快照</view>
    </view>

    <view class="backup-section">
      <text class="backup-title">恢复备份</text>
      <text class="backup-warning">{{ warningText }}</text>

      <view class="backup-file-row">
        <view
          v-if="fileImportSupported"
          class="backup-file-button"
          :class="{ 'is-disabled': fileBusy }"
          hover-class="is-pressed"
          @tap="chooseFile"
        >{{ fileBusy ? '读取中…' : fileImportLabel }}</view>
        <view class="backup-file-button" hover-class="is-pressed" @tap="pasteText">粘贴</view>
      </view>

      <view class="restore-scope-row">
        <view
          v-for="item in scopes"
          :key="item.key"
          class="restore-scope"
          :class="{ 'is-active': scope === item.key }"
          hover-class="is-pressed"
          @tap="scope = item.key"
        >{{ item.label }}</view>
      </view>

      <textarea
        v-model="restoreText"
        class="backup-textarea"
        :maxlength="-1"
        placeholder="粘贴或选择导出的完整备份 JSON"
        auto-height
      />
      <view
        class="backup-button"
        :class="{ 'is-disabled': !restoreText.trim() || fileBusy }"
        hover-class="is-pressed"
        @tap="submitRestore"
      >{{ restoreButtonLabel }}</view>
    </view>
  </BottomSheet>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import BottomSheet from './BottomSheet.vue';
import {
  backupFileExportLabel,
  backupFileExportSupported,
  backupFileImportLabel,
  backupFileImportSupported,
  chooseBackupFileText,
} from '../platform/file-transfer.js';

const props = defineProps({
  visible: Boolean,
  summary: { type: Array, default: () => [] },
  safety: { type: Object, default: null },
});

const emit = defineEmits(['close', 'export', 'restore', 'restore-safety']);
const restoreText = ref('');
const scope = ref('all');
const fileBusy = ref(false);
const fileImportSupported = backupFileImportSupported;
const fileExportSupported = backupFileExportSupported;
const fileImportLabel = backupFileImportLabel;
const fileExportLabel = backupFileExportLabel;
const scopes = [
  { key: 'all', label: '全部数据' },
  { key: 'library', label: '仅题库' },
  { key: 'stats', label: '仅战绩' },
];

const warningText = computed(() => {
  if (scope.value === 'library') return '只恢复题库，当前对局、战绩和偏好保持不变。';
  if (scope.value === 'stats') return '只恢复战绩与每日进度，当前对局、题库和偏好保持不变。';
  return '恢复会用备份覆盖当前全部数据，且不能撤销；恢复前会自动保存一份安全快照。';
});

const restoreButtonLabel = computed(() => {
  if (scope.value === 'library') return '恢复题库';
  if (scope.value === 'stats') return '恢复战绩与每日进度';
  return '恢复全部数据';
});

watch(() => props.visible, (visible) => {
  if (!visible) return;
  restoreText.value = '';
  scope.value = 'all';
  fileBusy.value = false;
});

function showFileMessage(message) {
  try {
    uni.showToast({ title: message, icon: 'none', duration: 2600 });
  } catch (error) {
    // Ignore toast failures.
  }
}

async function chooseFile() {
  if (fileBusy.value) return;
  fileBusy.value = true;
  try {
    const file = await chooseBackupFileText();
    restoreText.value = file.text;
    showFileMessage(`已读取 ${file.name}，请确认恢复范围。`);
  } catch (error) {
    if (!error || !error.cancelled) {
      showFileMessage((error && error.message) || '读取备份文件失败。');
    }
  } finally {
    fileBusy.value = false;
  }
}

function pasteText() {
  uni.getClipboardData({
    success: (result) => {
      if (result && typeof result.data === 'string') restoreText.value = result.data;
    },
    fail: () => {
      showFileMessage('没有读取到剪贴板内容。');
    },
  });
}

function submitRestore() {
  const text = restoreText.value.trim();
  if (!text || fileBusy.value) return;
  emit('restore', { text, scope: scope.value });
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

.backup-title {
  display: block;
  color: var(--ink);
  font-size: 25rpx;
  font-weight: 800;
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
.backup-secondary,
.backup-file-button {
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

.backup-secondary,
.backup-file-button {
  color: var(--ink-soft);
  border-color: var(--line);
  background: var(--panel-strong);
}

.safety-restore-button {
  margin-top: 14rpx;
}

.backup-button.is-disabled,
.backup-file-button.is-disabled {
  opacity: 0.36;
}

.backup-file-row {
  display: flex;
  gap: 10rpx;
  margin-top: 14rpx;
}

.backup-file-button {
  flex: 1;
  min-height: 64rpx;
  font-size: 20rpx;
}

.restore-scope-row {
  display: flex;
  gap: 8rpx;
  margin-top: 14rpx;
}

.restore-scope {
  flex: 1;
  padding: 12rpx 8rpx;
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  color: var(--ink-soft);
  font-size: 20rpx;
  font-weight: 700;
  text-align: center;
  background: var(--panel-strong);
}

.restore-scope.is-active {
  border-color: transparent;
  color: #fffaf3;
  background: var(--teal);
}

.backup-textarea {
  display: block;
  width: 100%;
  min-height: 160rpx;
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
