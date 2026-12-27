<template>
  <BottomSheet
    :visible="visible"
    title="规则与候选解释"
    subtitle="当前玩法的约束，以及选中格候选数的来源。"
    kicker="RULE GUIDE"
    @close="$emit('close')"
  >
    <view class="guide-section">
      <text class="guide-heading">当前规则</text>
      <view v-for="rule in ruleRefs" :key="rule.key" class="guide-rule">
        <view class="guide-rule-head">
          <text class="guide-rule-name">{{ rule.label }}</text>
          <text v-if="rule.formula" class="guide-rule-formula">{{ rule.formula }}</text>
        </view>
        <text class="guide-rule-desc">{{ rule.description }}</text>
      </view>
    </view>

    <view class="guide-section">
      <view class="guide-section-head">
        <text class="guide-heading">候选解释</text>
        <text v-if="explanation" class="guide-cell">{{ explanation.cell }}</text>
      </view>

      <text v-if="!explanation" class="guide-empty">先在棋盘上点选一个空格，再打开这里查看候选排除原因。</text>
      <text v-else-if="explanation.filled" class="guide-empty">{{ explanation.cell }} 已经填入 {{ explanation.filled }}，无需计算候选。</text>
      <text v-else-if="explanation.unavailable" class="guide-empty">当前盘面存在冲突，暂时无法计算候选数。</text>
      <template v-else>
        <view class="guide-candidates">
          <text class="guide-candidates-label">当前可填</text>
          <view class="guide-candidate-list">
            <text v-for="digit in explanation.candidates" :key="digit" class="guide-candidate-chip">{{ digit }}</text>
            <text v-if="explanation.candidates.length === 0" class="guide-candidate-empty">无</text>
          </view>
        </view>

        <view v-if="explanation.eliminated.length === 0" class="guide-all-ok">
          所有数字目前都能放入这一格。
        </view>
        <view v-for="item in explanation.eliminated" :key="item.digit" class="guide-eliminated">
          <text class="guide-digit">{{ item.digit }}</text>
          <view class="guide-reasons">
            <text v-for="(reason, index) in item.reasons" :key="`${item.digit}-${reason.type}-${index}`" class="guide-reason">
              {{ reasonDisplay(reason) }}
            </text>
          </view>
        </view>

        <text v-if="isVariant" class="guide-note">专项变体的部分候选来自规则传播或组合约束，这里只展开直接可解释的排除原因。</text>
      </template>
    </view>
  </BottomSheet>
</template>

<script setup>
import { computed } from 'vue';
import BottomSheet from './BottomSheet.vue';
import { explainCandidates, ruleReference } from '../core/rule-explain.js';

const props = defineProps({
  visible: Boolean,
  rules: { type: Object, default: () => ({}) },
  values: { type: Array, default: () => new Array(81).fill(0) },
  selected: { type: Number, default: -1 },
});

defineEmits(['close']);

const ruleRefs = computed(() => ruleReference(props.rules || {}));
const explanation = computed(() => explainCandidates(props.values, props.rules || {}, props.selected));
const isVariant = computed(() => Boolean(props.rules && props.rules.variant));

function reasonDisplay(reason) {
  if (reason.text) return reason.text;
  if (!reason.cell) return reason.label;
  return `${reason.label}：${reason.cell}=${reason.value}`;
}
</script>

<style scoped>
.guide-section + .guide-section {
  margin-top: 28rpx;
}

.guide-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.guide-heading {
  display: block;
  color: var(--ink);
  font-size: 26rpx;
  font-weight: 800;
  line-height: 1.35;
}

.guide-cell {
  padding: 4rpx 12rpx;
  border-radius: 999rpx;
  color: var(--teal-deep);
  font-size: 20rpx;
  font-weight: 700;
  background: var(--teal-soft);
}

.guide-rule {
  margin-top: 12rpx;
  padding: 16rpx 18rpx;
  border: 1rpx solid var(--line);
  border-radius: 14rpx;
  background: var(--panel-soft);
}

.guide-rule-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8rpx 12rpx;
}

.guide-rule-name {
  color: var(--ink-2);
  font-size: 23rpx;
  font-weight: 800;
}

.guide-rule-formula {
  color: var(--accent-deep);
  font-size: 19rpx;
  font-weight: 700;
}

.guide-rule-desc {
  display: block;
  margin-top: 6rpx;
  color: var(--muted);
  font-size: 20rpx;
  line-height: 1.5;
}

.guide-empty {
  display: block;
  margin-top: 12rpx;
  color: var(--muted);
  font-size: 22rpx;
  line-height: 1.6;
}

.guide-candidates {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-top: 14rpx;
}

.guide-candidates-label {
  flex: none;
  color: var(--ink-soft);
  font-size: 21rpx;
  font-weight: 700;
}

.guide-candidate-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
}

.guide-candidate-chip {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44rpx;
  height: 44rpx;
  border-radius: 12rpx;
  color: var(--teal-deep);
  font-family: Cambria, "Songti SC", "SimSun", Georgia, serif;
  font-size: 27rpx;
  font-weight: 700;
  background: var(--teal-soft);
}

.guide-candidate-empty {
  color: var(--danger);
  font-size: 22rpx;
  font-weight: 700;
}

.guide-all-ok {
  margin-top: 14rpx;
  padding: 14rpx 16rpx;
  border-radius: 12rpx;
  color: var(--teal-deep);
  font-size: 21rpx;
  line-height: 1.5;
  background: var(--teal-soft);
}

.guide-eliminated {
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
  margin-top: 12rpx;
  padding: 12rpx 14rpx;
  border: 1rpx solid var(--line);
  border-radius: 12rpx;
  background: var(--panel-strong);
}

.guide-digit {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 38rpx;
  height: 38rpx;
  border-radius: 50%;
  color: var(--danger);
  font-size: 22rpx;
  font-weight: 800;
  background: var(--danger-soft);
}

.guide-reasons {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 6rpx 10rpx;
  padding-top: 3rpx;
}

.guide-reason {
  padding: 4rpx 10rpx;
  border-radius: 8rpx;
  color: var(--ink-soft);
  font-size: 19rpx;
  line-height: 1.35;
  background: var(--panel-soft);
}

.guide-note {
  display: block;
  margin-top: 14rpx;
  color: var(--muted);
  font-size: 19rpx;
  line-height: 1.5;
}
</style>
