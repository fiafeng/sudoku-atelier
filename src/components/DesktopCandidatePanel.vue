<template>
  <view class="candidate-panel">
    <view class="candidate-head">
      <text class="candidate-title">候选解释</text>
      <text v-if="explanation" class="candidate-cell">{{ explanation.cell }}</text>
    </view>
    <text v-if="!explanation" class="candidate-empty">选择棋盘上的空格，查看候选数与排除原因。</text>
    <text v-else-if="explanation.filled" class="candidate-empty">{{ explanation.cell }} 已填入 {{ explanation.filled }}，无需计算候选。</text>
    <text v-else-if="explanation.unavailable" class="candidate-empty">当前盘面存在冲突，暂时无法计算候选。</text>
    <template v-else>
      <view class="candidate-allowed">
        <text class="candidate-allowed-label">可填</text>
        <view class="candidate-chips">
          <text v-for="digit in explanation.candidates" :key="digit" class="candidate-chip">{{ digit }}</text>
          <text v-if="explanation.candidates.length === 0" class="candidate-none">无</text>
        </view>
      </view>
      <view v-if="explanation.eliminated.length" class="candidate-eliminated">
        <view v-for="item in explanation.eliminated" :key="item.digit" class="candidate-row">
          <text class="candidate-digit">{{ item.digit }}</text>
          <text class="candidate-reason">{{ reasonText(item) }}</text>
        </view>
      </view>
      <text v-else class="candidate-empty">所有数字目前都能放入这一格。</text>
      <text v-if="isVariant" class="candidate-note">专项变体只展示直接约束；其余候选来自规则传播。</text>
    </template>
  </view>
</template>

<script setup>
import { computed } from 'vue';
import { explainCandidates } from '../core/rule-explain.js';

const props = defineProps({
  rules: { type: Object, default: () => ({}) },
  values: { type: Array, default: () => new Array(81).fill(0) },
  selected: { type: Number, default: -1 },
});

const explanation = computed(() => explainCandidates(props.values, props.rules || {}, props.selected));
const isVariant = computed(() => Boolean(props.rules && props.rules.variant));

function reasonText(item) {
  return item.reasons.map((reason) => {
    if (reason.text) return reason.text;
    if (!reason.cell) return reason.label;
    return `${reason.label} ${reason.cell}=${reason.value}`;
  }).join('；');
}
</script>

<style scoped>
.candidate-panel {
  margin-top: 18rpx;
  padding: 18rpx;
  border: 1rpx solid var(--line);
  border-radius: 16rpx;
  background: var(--panel-soft);
}

.candidate-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.candidate-title {
  color: var(--ink);
  font-size: 24rpx;
  font-weight: 800;
}

.candidate-cell {
  padding: 4rpx 12rpx;
  border-radius: 999rpx;
  color: var(--teal-deep);
  font-size: 19rpx;
  font-weight: 700;
  background: var(--teal-soft);
}

.candidate-empty {
  display: block;
  margin-top: 10rpx;
  color: var(--muted);
  font-size: 20rpx;
  line-height: 1.5;
}

.candidate-allowed {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 12rpx;
}

.candidate-allowed-label {
  flex: none;
  color: var(--ink-soft);
  font-size: 19rpx;
  font-weight: 700;
}

.candidate-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.candidate-chip {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42rpx;
  height: 42rpx;
  border-radius: 12rpx;
  color: var(--teal-deep);
  font-family: Cambria, "Songti SC", "SimSun", Georgia, serif;
  font-size: 26rpx;
  font-weight: 700;
  background: var(--teal-soft);
}

.candidate-none {
  color: var(--danger);
  font-size: 20rpx;
  font-weight: 700;
}

.candidate-eliminated {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  margin-top: 12rpx;
}

.candidate-row {
  display: flex;
  align-items: flex-start;
  gap: 10rpx;
}

.candidate-digit {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 34rpx;
  height: 34rpx;
  border-radius: 50%;
  color: var(--danger);
  font-size: 20rpx;
  font-weight: 800;
  background: var(--danger-soft);
}

.candidate-reason {
  flex: 1;
  padding-top: 3rpx;
  color: var(--ink-soft);
  font-size: 18rpx;
  line-height: 1.45;
}

.candidate-note {
  display: block;
  margin-top: 12rpx;
  color: var(--muted);
  font-size: 18rpx;
  line-height: 1.45;
}
</style>
