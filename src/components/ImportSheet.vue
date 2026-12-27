<template>
  <BottomSheet
    :visible="visible"
    title="导入题面"
    subtitle="粘贴 81 位题面、分享链接或导出的 JSON；会按所选规则校验唯一解。"
    kicker="IMPORT"
    footer
    @close="$emit('close')"
  >
    <view class="field-group">
      <view class="field-head">
        <text class="field-label">题面</text>
        <view class="field-link" hover-class="is-pressed" @tap="pasteFromClipboard">粘贴</view>
      </view>
      <textarea
        v-model="puzzleText"
        class="import-textarea"
        :maxlength="-1"
        placeholder="例如 53..7....6..195....98....6...，也可以粘贴分享链接或 JSON"
        auto-height
      />
    </view>

    <view class="field-group">
      <view class="field-head">
        <text class="field-label">特殊规则</text>
        <text class="field-hint">不选则按标准数独校验</text>
      </view>
      <view class="rule-chips">
        <view
          class="rule-chip"
          :class="{ 'is-active': ruleCount === 0 }"
          hover-class="is-pressed"
          @tap="clearRules"
        >标准</view>
        <view
          v-for="rule in ruleDefinitions"
          :key="rule.key"
          class="rule-chip"
          :class="{ 'is-active': rules[rule.key], 'is-disabled': ruleDisabled(rule.key) }"
          hover-class="is-pressed"
          @tap="toggleRule(rule.key)"
        >{{ rule.label }}</view>
      </view>
      <text class="field-note">分享链接或 JSON 中带有规则时会优先使用它自带的规则。</text>
    </view>

    <view class="field-group">
      <text class="field-label">名称（可选）</text>
      <input
        v-model="name"
        class="import-input"
        :maxlength="80"
        placeholder="自定义题面"
      />
    </view>

    <text v-if="message" class="import-message" :class="{ 'is-success': messageSuccess }">{{ message }}</text>

    <template #footer>
      <view class="sheet-footer-row">
        <view class="ghost-button" hover-class="is-pressed" @tap="$emit('close')">取消</view>
        <view
          class="primary-button sheet-submit"
          :class="{ 'is-disabled': working }"
          hover-class="is-pressed"
          @tap="submitImport"
        >{{ working ? '校验中…' : '校验并导入' }}</view>
      </view>
    </template>
  </BottomSheet>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue';
import BottomSheet from './BottomSheet.vue';
import * as Game from '../core/game-api.js';
import { parseImportText } from '../core/transfer.js';

const props = defineProps({
  visible: Boolean,
  initialRules: { type: Object, default: () => ({}) },
});

const emit = defineEmits(['close', 'imported']);
const ruleDefinitions = Game.RULE_DEFINITIONS;
const rules = reactive({
  diagonal: false,
  antiKnight: false,
  antiKing: false,
  nonConsecutive: false,
});
const puzzleText = ref('');
const name = ref('');
const message = ref('');
const messageSuccess = ref(false);
const working = ref(false);

const ruleCount = computed(() => Game.RULE_KEYS.filter((key) => rules[key]).length);

function resetForm() {
  puzzleText.value = '';
  name.value = '';
  message.value = '';
  messageSuccess.value = false;
  working.value = false;
  for (const key of Game.RULE_KEYS) rules[key] = Boolean(props.initialRules && props.initialRules[key]);
}

watch(() => props.visible, (visible) => {
  if (visible) resetForm();
});

function setMessage(text, success) {
  message.value = text;
  messageSuccess.value = Boolean(success);
}

function selectedRules() {
  const next = {};
  for (const key of Game.RULE_KEYS) next[key] = Boolean(rules[key]);
  return Game.normalizeRules(next);
}

function ruleDisabled(key) {
  if (!rules[key] && ruleCount.value === 0) return false;
  if (rules[key]) return false;
  try {
    return !Game.canToggleRule(selectedRules(), key);
  } catch (error) {
    return true;
  }
}

function clearRules() {
  for (const key of Game.RULE_KEYS) rules[key] = false;
  message.value = '';
}

function toggleRule(key) {
  if (rules[key]) {
    rules[key] = false;
    message.value = '';
    return;
  }
  let allowed = false;
  try {
    allowed = Game.canToggleRule(selectedRules(), key);
  } catch (error) {
    allowed = false;
  }
  if (!allowed) {
    setMessage('对角线最多再叠加一种特殊规则。', false);
    return;
  }
  rules[key] = true;
  message.value = '';
}

function pasteFromClipboard() {
  uni.getClipboardData({
    success: (result) => {
      const text = result && result.data ? String(result.data) : '';
      if (text) puzzleText.value = text;
    },
    fail: () => {
      try {
        uni.showToast({ title: '无法读取剪贴板，请手动粘贴。', icon: 'none' });
      } catch (error) {
        // Ignore clipboard failures.
      }
    },
  });
}

function submitImport() {
  if (working.value) return;
  const fallbackRules = selectedRules();
  if (!Game.isRuleCombinationValid(fallbackRules)) {
    setMessage('当前规则组合无效。', false);
    return;
  }
  working.value = true;
  message.value = '';
  nextTick(() => {
    setTimeout(() => {
      let result;
      try {
        result = parseImportText(puzzleText.value, fallbackRules);
      } catch (error) {
        result = { error: error && error.message ? error.message : '导入失败，请稍后重试。' };
      }
      working.value = false;
      if (!result || result.error) {
        setMessage((result && result.error) || '导入失败，请检查题面。', false);
        return;
      }
      messageSuccess.value = true;
      message.value = '校验通过，正在导入…';
      emit('imported', {
        game: result.game,
        name: name.value,
      });
    }, 30);
  });
}
</script>

<style scoped>
.field-group {
  margin-bottom: 26rpx;
}

.field-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 10rpx;
}

.field-label {
  display: block;
  margin-bottom: 10rpx;
  color: var(--ink);
  font-size: 24rpx;
  font-weight: 800;
}

.field-head .field-label {
  margin-bottom: 0;
}

.field-hint,
.field-note {
  color: var(--muted);
  font-size: 20rpx;
  line-height: 1.5;
}

.field-note {
  display: block;
  margin-top: 10rpx;
}

.field-link {
  color: var(--teal-deep);
  font-size: 22rpx;
  font-weight: 700;
}

.import-textarea {
  width: 100%;
  min-height: 160rpx;
  padding: 18rpx;
  border: 1rpx solid var(--line);
  border-radius: 16rpx;
  color: var(--ink);
  font-family: "PingFang SC", "Microsoft YaHei UI", sans-serif;
  font-size: 23rpx;
  line-height: 1.55;
  background: var(--panel-strong);
}

.rule-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 10rpx;
}

.rule-chip {
  padding: 11rpx 20rpx;
  border: 1rpx solid var(--line);
  border-radius: 999rpx;
  color: var(--ink-soft);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1.2;
  background: var(--panel-strong);
}

.rule-chip.is-active {
  border-color: rgba(30, 114, 103, 0.45);
  color: var(--teal-deep);
  background: var(--teal-soft);
}

.rule-chip.is-disabled {
  opacity: 0.36;
}

.import-input {
  width: 100%;
  height: 78rpx;
  padding: 0 18rpx;
  border: 1rpx solid var(--line);
  border-radius: 14rpx;
  color: var(--ink);
  font-size: 24rpx;
  background: var(--panel-strong);
}

.import-message {
  display: block;
  padding: 16rpx 18rpx;
  border: 1rpx solid rgba(173, 73, 52, 0.35);
  border-radius: 14rpx;
  color: var(--accent-deep);
  font-size: 22rpx;
  line-height: 1.5;
  background: var(--accent-tint);
}

.import-message.is-success {
  border-color: rgba(30, 114, 103, 0.35);
  color: var(--teal-deep);
  background: var(--teal-soft);
}

.sheet-footer-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.ghost-button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 74rpx;
  padding: 0 24rpx;
  border: 1rpx solid var(--line);
  border-radius: 16rpx;
  color: var(--ink-soft);
  font-size: 23rpx;
  font-weight: 700;
  background: var(--panel-strong);
}

.primary-button {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 76rpx;
  padding: 0 28rpx;
  border-radius: 16rpx;
  color: #fffaf3;
  font-size: 25rpx;
  font-weight: 800;
  background: var(--accent);
}

.primary-button.is-disabled {
  opacity: 0.5;
}

.sheet-submit {
  min-width: 250rpx;
}
</style>
