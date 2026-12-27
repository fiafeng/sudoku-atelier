<template>
  <view v-if="visible" class="wt-root" @tap="close">
    <view class="wt-panel" @tap.stop>
      <view class="wt-header">
      <view class="wt-top">
        <view class="wt-heading">
          <text class="wt-kicker">WALKTHROUGH</text>
          <text class="wt-title">逐步推理</text>
        </view>
        <view class="wt-close" hover-class="is-pressed" @tap="close">×</view>
      </view>
      <text class="wt-context">{{ context }}</text>
      <text v-if="manualNote" class="wt-manual-note">青色数字为手动填写：{{ manualNote }}</text>
      <view class="wt-source-row">
        <view
          class="wt-source"
          :class="{ 'is-active': activeSource === 'original' }"
          hover-class="is-pressed"
          @tap="requestSource('original')"
        >系统标准解法</view>
        <view
          class="wt-source"
          :class="{ 'is-active': activeSource === 'current', 'is-disabled': !currentSource.available }"
          hover-class="is-pressed"
          @tap="requestSource('current')"
        >当前确认盘面</view>
        <view
          class="wt-candidate-toggle"
          :class="{ 'is-active': showCandidates }"
          hover-class="is-pressed"
          @tap="showCandidates = !showCandidates"
        >候选数</view>
      </view>
      <text v-if="sourceNote" class="wt-source-note" :class="{ 'is-warning': sourceWarning }">{{ sourceNote }}</text>
    </view>

    <scroll-view class="wt-scroll" scroll-y>
      <view class="wt-scroll-inner">
        <view class="wt-board">
          <SudokuBoard
            :values="boardValues"
            :display-masks="displayMasks"
            :cell-classes="cellClasses"
            :pick-masks="marks.pickMasks"
            :cut-masks="marks.cutMasks"
            :overlay="overlay"
            disabled
          />
        </view>

        <view class="wt-step-card" :class="{ 'is-trial': isTrialStep }">
          <view class="wt-step-top">
            <text class="wt-counter">{{ counterText }}</text>
            <text class="wt-badge" :class="{ 'is-trial': isTrialStep }">{{ badgeText }}</text>
          </view>
          <text class="wt-technique">{{ techniqueText }}</text>
          <text class="wt-message">{{ messageText }}</text>
          <view v-if="candidateLine" class="wt-candidate-line">
            <text class="wt-candidate-label">本步涉及的候选数</text>
            <text class="wt-candidate-value">{{ candidateLine }}</text>
          </view>
        </view>

        <view v-if="branches.length" class="wt-branches">
          <text class="wt-section-title">分支验证</text>
          <text class="wt-section-note">完整求解器已验证这些候选会让题目无解；展开可查看一条矛盾路径。</text>
          <view v-for="(branch, branchIndex) in branches" :key="branchIndex" class="wt-branch">
            <view class="wt-branch-head" hover-class="is-pressed" @tap="toggleBranch(branchIndex)">
              <text class="wt-branch-title">{{ branchTitle(branch) }}</text>
              <text class="wt-branch-toggle">{{ expandedBranches[branchIndex] ? '收起' : '展开' }}</text>
            </view>
            <view v-if="expandedBranches[branchIndex]" class="wt-branch-body">
              <view v-for="(branchStep, stepIndex) in branch.steps || []" :key="stepIndex" class="wt-branch-step">
                <text class="wt-branch-index">{{ stepIndex + 1 }}.</text>
                <text class="wt-branch-message">{{ branchStep.name }}：{{ branchStep.message }}</text>
              </view>
              <text class="wt-branch-final">{{ branch.finalMessage }}</text>
            </view>
          </view>
        </view>

        <view class="wt-directory">
          <view class="wt-directory-head" hover-class="is-pressed" @tap="directoryOpen = !directoryOpen">
            <text class="wt-directory-title">步骤目录 · {{ steps.length }} 步</text>
            <text class="wt-directory-action">{{ directoryOpen ? '收起' : '展开' }}</text>
          </view>
          <scroll-view v-if="directoryOpen" class="wt-step-list" scroll-y>
            <view
              v-for="(step, stepIndex) in steps"
              :key="stepIndex"
              class="wt-step-item"
              :class="{ 'is-active': stepIndex === index, 'is-key': step.level >= 2 || step.trial }"
              hover-class="is-pressed"
              @tap="jumpStep(stepIndex)"
            >
              <text class="wt-step-item-index">{{ String(stepIndex + 1).padStart(2, '0') }}</text>
              <text class="wt-step-item-name">{{ step.name }} · {{ step.message }}</text>
            </view>
          </scroll-view>
        </view>
      </view>
    </scroll-view>

    <view class="wt-footer">
      <view class="wt-control" :class="{ 'is-disabled': index <= 0 }" hover-class="is-pressed" @tap="prevStep">上一步</view>
      <view class="wt-control is-primary" :class="{ 'is-disabled': atEnd }" hover-class="is-pressed" @tap="nextStep">下一步</view>
      <view class="wt-control" :class="{ 'is-disabled': nextKeyIndex < 0 }" hover-class="is-pressed" @tap="nextKeyStep">下一关键步</view>
      <view class="wt-control" :class="{ 'is-playing': autoPlaying }" hover-class="is-pressed" @tap="toggleAuto">{{ autoLabel }}</view>
    </view>
    </view>
  </view>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import SudokuBoard from './SudokuBoard.vue';
import * as Game from '../core/game-api.js';
import { manualFillEntries } from '../core/rule-explain.js';

const props = defineProps({
  visible: Boolean,
  walkthrough: { type: Object, default: null },
  currentSource: {
    type: Object,
    default: () => ({ available: false, progress: 0, reason: '当前没有对局。' }),
  },
  overlay: {
    type: Object,
    default: () => ({ boxes: [], lines: [], dots: [], cageSums: {} }),
  },
});

const emit = defineEmits(['close', 'source']);
const EMPTY_MASKS = () => new Array(81).fill(0);

const index = ref(0);
const showCandidates = ref(true);
const autoPlaying = ref(false);
const directoryOpen = ref(false);
const expandedBranches = ref({});
let autoTimer = null;

const steps = computed(() => (props.walkthrough && props.walkthrough.steps) || []);
const atEnd = computed(() => !props.walkthrough || index.value >= steps.value.length);
const currentStep = computed(() => (atEnd.value ? null : steps.value[index.value] || null));
const activeSource = computed(() => (props.walkthrough && props.walkthrough.sourceMode) || 'original');
const context = computed(() => (props.walkthrough && props.walkthrough.context) || '');
const branches = computed(() => (currentStep.value && currentStep.value.branches) || []);
const isTrialStep = computed(() => Boolean(currentStep.value && currentStep.value.trial));
const nextKeyIndex = computed(() => {
  if (!props.walkthrough || atEnd.value) return -1;
  for (let i = index.value + 1; i < steps.value.length; i += 1) {
    const step = steps.value[i];
    if (step.level >= 2 || step.trial) return i;
  }
  return -1;
});
const autoLabel = computed(() => {
  if (autoPlaying.value) return '暂停播放';
  if (atEnd.value) return '从头播放';
  return '自动播放';
});

const counterText = computed(() => {
  if (!props.walkthrough) return '';
  if (!atEnd.value) return `第 ${index.value + 1} / ${steps.value.length} 步`;
  return props.walkthrough.solved ? '推理完成' : '推理停止';
});
const badgeText = computed(() => {
  if (atEnd.value) return props.walkthrough && props.walkthrough.solved ? '全部完成' : '还有空格';
  const step = currentStep.value;
  if (!step) return '';
  if (step.trial) return '需要试探';
  return Game.LOGIC_LEVEL_LABELS[step.level] || `等级 ${step.level}`;
});
const techniqueText = computed(() => {
  if (atEnd.value) {
    return props.walkthrough && props.walkthrough.solved ? '所有空格都已在推理中填出' : '当前技巧无法继续填完';
  }
  return currentStep.value ? currentStep.value.name : '';
});
const messageText = computed(() => {
  if (!props.walkthrough) return '';
  if (!atEnd.value) return currentStep.value ? currentStep.value.message : '';
  const total = steps.value.length;
  const trialText = props.walkthrough.trialCount > 0
    ? `其中反证试探 ${props.walkthrough.trialCount} 步。`
    : '全程没有使用反证试探。';
  const startText = activeSource.value === 'current' ? '从当前确认盘面开始' : '从系统标准解法开始';
  if (props.walkthrough.solved) {
    return `${startText}，共 ${total} 步，${trialText}可用“上一步”回看每一步的候选数和依据。`;
  }
  return `在当前技巧与试探范围内停在第 ${index.value} 步，仍有空格未填出。`;
});

const sourceNote = computed(() => {
  const source = props.currentSource || {};
  if (!source.available) return source.reason || '';
  if (activeSource.value === 'current') {
    return source.progress > 0
      ? `正在使用当前确认盘面：${source.progress} 格手动填写全部校验正确。`
      : '当前确认盘面尚无手动填写，等同于系统标准解法。';
  }
  return source.progress > 0 ? `当前盘面已确认 ${source.progress} 格，可切换到当前确认盘面。` : '';
});
const sourceWarning = computed(() => {
  const source = props.currentSource || {};
  return !source.available && /不符/.test(source.reason || '');
});

const manualEntries = computed(() => {
  const walkthrough = props.walkthrough;
  if (!walkthrough || walkthrough.sourceMode !== 'current') return [];
  return manualFillEntries(walkthrough.initial, walkthrough.givens);
});
const manualIndexes = computed(() => new Set(manualEntries.value.map((entry) => entry.index)));
const manualNote = computed(() => {
  if (!manualEntries.value.length) return '';
  const listed = manualEntries.value.slice(0, 5).map((entry) => `${Game.cellName(entry.index)}=${entry.value}`);
  const rest = manualEntries.value.length - listed.length;
  return `${listed.join('、')}${rest > 0 ? ` 等 ${manualEntries.value.length} 格` : ''}`;
});

const boardValues = computed(() => {
  if (!props.walkthrough) return new Array(81).fill(0);
  if (atEnd.value) return props.walkthrough.finalValues || props.walkthrough.board || new Array(81).fill(0);
  return (currentStep.value && currentStep.value.valuesBefore) || props.walkthrough.initial || new Array(81).fill(0);
});

const marks = computed(() => {
  const pickMasks = EMPTY_MASKS();
  const cutMasks = EMPTY_MASKS();
  const unit = new Set();
  const target = new Set();
  const step = currentStep.value;
  if (!step) {
    return { pickMasks, cutMasks, unit, target };
  }
  for (const placement of step.placements || []) {
    pickMasks[placement.index] |= 1 << (placement.digit - 1);
    target.add(placement.index);
  }
  for (const elimination of step.eliminations || []) {
    cutMasks[elimination.index] |= 1 << (elimination.digit - 1);
    target.add(elimination.index);
  }
  if (step.trial && Array.isArray(step.alternatives)) {
    for (const placement of step.placements || []) {
      for (const digit of step.alternatives) {
        cutMasks[placement.index] |= 1 << (digit - 1);
      }
    }
  }
  for (const cell of step.cells || []) target.add(cell);
  for (const house of step.units || []) {
    for (const cell of house.cells || []) unit.add(cell);
  }
  return { pickMasks, cutMasks, unit, target };
});

const displayMasks = computed(() => {
  if (!showCandidates.value || !currentStep.value) return EMPTY_MASKS();
  const masks = currentStep.value.candidatesBefore;
  return Array.isArray(masks) ? masks : EMPTY_MASKS();
});

const candidateLine = computed(() => {
  const step = currentStep.value;
  if (!step) return '';
  const placement = (step.placements || [])[0];
  if (!placement) return '';
  const masks = step.candidatesBefore || [];
  const mask = masks[placement.index] || 0;
  const digits = [];
  for (let digit = 1; digit <= 9; digit += 1) {
    if (mask & (1 << (digit - 1))) digits.push(digit);
  }
  if (!digits.length) return '';
  return `${Game.cellName(placement.index)}：候选数 ${digits.join('、')}；本步填入 ${placement.digit}`;
});

const cellClasses = computed(() => {
  const classes = new Array(81).fill('');
  const values = boardValues.value;
  const givens = (props.walkthrough && props.walkthrough.givens) || [];
  for (let i = 0; i < 81; i += 1) {
    const parts = [];
    if (givens[i]) parts.push('is-given');
    else if (values[i] !== 0) parts.push('is-user');
    if (manualIndexes.value.has(i)) parts.push('is-manual');
    if (!atEnd.value) {
      if (marks.value.unit.has(i)) parts.push('is-step-unit');
      if (marks.value.target.has(i)) parts.push('is-step-target');
    }
    classes[i] = parts.join(' ');
  }
  return classes;
});

function close() {
  stopAuto();
  emit('close');
}

function requestSource(mode) {
  if (mode === activeSource.value) return;
  if (mode === 'current' && !props.currentSource.available) return;
  stopAuto();
  emit('source', mode);
}

function toggleBranch(branchIndex) {
  expandedBranches.value = {
    ...expandedBranches.value,
    [branchIndex]: !expandedBranches.value[branchIndex],
  };
}

function branchTitle(branch) {
  const placement = (currentStep.value && currentStep.value.placements || [])[0];
  const cell = placement ? Game.cellName(placement.index) : '当前格';
  let outcome = '搜索未完成';
  if (branch.outcome === 'contradiction') outcome = '产生矛盾';
  else if (branch.outcome === 'solution') outcome = '能完成题目';
  return `假设 ${cell} = ${branch.digit} → ${outcome}`;
}

function resetStepState() {
  index.value = 0;
  directoryOpen.value = false;
  expandedBranches.value = {};
}

watch(
  () => props.walkthrough,
  () => {
    resetStepState();
  },
);

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      showCandidates.value = true;
      resetStepState();
    } else {
      stopAuto();
    }
  },
);

function stopAuto() {
  if (autoTimer !== null) {
    clearInterval(autoTimer);
    autoTimer = null;
  }
  autoPlaying.value = false;
}

function startAuto() {
  if (!props.walkthrough || !steps.value.length) return;
  stopAuto();
  if (index.value >= steps.value.length) index.value = 0;
  autoPlaying.value = true;
  autoTimer = setInterval(() => {
    if (!props.visible) {
      stopAuto();
      return;
    }
    if (index.value >= steps.value.length - 1) {
      index.value = steps.value.length;
      stopAuto();
      return;
    }
    index.value += 1;
  }, 1400);
}

function toggleAuto() {
  if (autoPlaying.value) stopAuto();
  else startAuto();
}

function prevStep() {
  if (index.value <= 0) return;
  stopAuto();
  index.value -= 1;
  expandedBranches.value = {};
}

function nextStep() {
  if (atEnd.value) return;
  stopAuto();
  index.value += 1;
  expandedBranches.value = {};
}

function nextKeyStep() {
  if (nextKeyIndex.value < 0) return;
  jumpStep(nextKeyIndex.value);
}

function jumpStep(stepIndex) {
  if (stepIndex < 0 || stepIndex >= steps.value.length) return;
  stopAuto();
  index.value = stepIndex;
  directoryOpen.value = false;
  expandedBranches.value = {};
}

onBeforeUnmount(stopAuto);
</script>

<style scoped>
.wt-root {
  position: fixed;
  top: var(--window-top, 0);
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 950;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(12, 16, 18, 0.55);
  color: var(--ink);
}

.wt-panel {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  color: var(--ink);
  background: var(--paper);
}

.wt-header {
  flex: none;
  padding: 20rpx 24rpx 12rpx;
  border-bottom: 1rpx solid var(--line);
  background: var(--panel);
}

.wt-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20rpx;
}

.wt-heading {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.wt-kicker {
  color: var(--accent);
  font-size: 19rpx;
  font-weight: 800;
  letter-spacing: 3rpx;
  line-height: 1.4;
}

.wt-title {
  margin-top: 2rpx;
  font-size: 38rpx;
  font-weight: 800;
  line-height: 1.25;
}

.wt-close {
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

.wt-context {
  display: block;
  margin-top: 8rpx;
  color: var(--muted);
  font-size: 22rpx;
  line-height: 1.5;
}

.wt-manual-note {
  display: block;
  margin-top: 5rpx;
  color: var(--accent-deep);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 1.45;
}

.wt-source-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10rpx;
  margin-top: 14rpx;
}

.wt-source,
.wt-candidate-toggle {
  padding: 8rpx 18rpx;
  border: 1rpx solid var(--line);
  border-radius: 999rpx;
  color: var(--ink-soft);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1.2;
  background: var(--panel-strong);
}

.wt-source.is-active,
.wt-candidate-toggle.is-active {
  border-color: transparent;
  color: var(--accent-deep);
  background: var(--accent-soft);
}

.wt-candidate-toggle.is-active {
  color: var(--teal-deep);
  background: var(--teal-soft);
}

.wt-source.is-disabled {
  opacity: 0.38;
}

.wt-source-note {
  display: block;
  margin-top: 8rpx;
  color: var(--muted);
  font-size: 20rpx;
  line-height: 1.5;
}

.wt-source-note.is-warning {
  color: var(--warning);
}

.wt-scroll {
  flex: 1;
  height: 0;
  min-height: 0;
}

.wt-scroll-inner {
  max-width: 620px;
  margin: 0 auto;
  padding: 20rpx 24rpx 30rpx;
}

.wt-board {
  width: 100%;
  max-width: 480px;
  margin: 0 auto;
}

.wt-step-card {
  margin-top: 22rpx;
  padding: 22rpx;
  border: 1rpx solid var(--line);
  border-radius: 20rpx;
  background: var(--panel);
}

.wt-step-card.is-trial {
  border-color: var(--gold);
  background-image: linear-gradient(135deg, var(--panel), var(--gold-soft));
}

.wt-step-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}

.wt-counter {
  color: var(--accent);
  font-size: 23rpx;
  font-weight: 800;
}

.wt-badge {
  padding: 5rpx 14rpx;
  border-radius: 999rpx;
  color: var(--teal-deep);
  font-size: 20rpx;
  font-weight: 700;
  background: var(--teal-soft);
}

.wt-badge.is-trial {
  color: var(--warning);
  background: var(--warning-soft);
}

.wt-technique {
  display: block;
  margin-top: 10rpx;
  font-size: 34rpx;
  font-weight: 800;
  line-height: 1.35;
}

.wt-message {
  display: block;
  margin-top: 8rpx;
  color: var(--ink-2);
  font-size: 26rpx;
  line-height: 1.65;
}

.wt-candidate-line {
  margin-top: 16rpx;
  padding: 16rpx 18rpx;
  border: 1rpx solid var(--line);
  border-radius: 14rpx;
  background: var(--panel-soft);
}

.wt-candidate-label,
.wt-candidate-value {
  display: block;
  font-size: 22rpx;
  line-height: 1.55;
}

.wt-candidate-label {
  color: var(--ink-soft);
  font-weight: 700;
}

.wt-candidate-value {
  margin-top: 3rpx;
  color: var(--ink-2);
}

.wt-branches {
  margin-top: 22rpx;
  padding: 22rpx;
  border: 1rpx solid var(--line);
  border-radius: 20rpx;
  background: var(--panel);
}

.wt-section-title {
  display: block;
  font-size: 28rpx;
  font-weight: 800;
}

.wt-section-note {
  display: block;
  margin-top: 6rpx;
  color: var(--muted);
  font-size: 21rpx;
  line-height: 1.55;
}

.wt-branch {
  margin-top: 14rpx;
  overflow: hidden;
  border: 1rpx solid var(--line);
  border-radius: 14rpx;
  background: var(--panel-soft);
}

.wt-branch-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding: 16rpx 18rpx;
}

.wt-branch-title {
  flex: 1;
  color: var(--ink);
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1.45;
}

.wt-branch-toggle {
  flex: none;
  color: var(--teal);
  font-size: 22rpx;
  font-weight: 700;
}

.wt-branch-body {
  padding: 0 18rpx 18rpx;
  border-top: 1rpx solid var(--line);
}

.wt-branch-step {
  display: flex;
  gap: 8rpx;
  margin-top: 12rpx;
}

.wt-branch-index {
  flex: none;
  color: var(--muted);
  font-size: 21rpx;
  line-height: 1.55;
}

.wt-branch-message {
  flex: 1;
  color: var(--ink-2);
  font-size: 22rpx;
  line-height: 1.55;
}

.wt-branch-final {
  display: block;
  margin-top: 14rpx;
  padding-top: 12rpx;
  border-top: 1rpx solid var(--line);
  color: var(--danger);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 1.5;
}

.wt-directory {
  margin-top: 22rpx;
  border: 1rpx solid var(--line);
  border-radius: 20rpx;
  background: var(--panel);
}

.wt-directory-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20rpx 22rpx;
}

.wt-directory-title {
  font-size: 24rpx;
  font-weight: 800;
}

.wt-directory-action {
  color: var(--muted);
  font-size: 21rpx;
}

.wt-step-list {
  max-height: 360rpx;
  border-top: 1rpx solid var(--line);
}

.wt-step-item {
  display: flex;
  gap: 12rpx;
  padding: 16rpx 20rpx;
  border-bottom: 1rpx solid var(--line);
}

.wt-step-item:last-child {
  border-bottom: 0;
}

.wt-step-item.is-active {
  background: var(--accent-soft);
}

.wt-step-item.is-key {
  background-image: linear-gradient(90deg, var(--panel-soft), transparent);
}

.wt-step-item.is-active.is-key {
  background-image: none;
}

.wt-step-item-index {
  flex: none;
  color: var(--muted);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1.5;
}

.wt-step-item-name {
  flex: 1;
  color: var(--ink-2);
  font-size: 21rpx;
  line-height: 1.5;
}

.wt-step-item.is-active .wt-step-item-index,
.wt-step-item.is-active .wt-step-item-name {
  color: var(--accent-deep);
}

.wt-footer {
  flex: none;
  display: flex;
  gap: 10rpx;
  padding: 14rpx 20rpx calc(18rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--line);
  background: var(--panel);
}

.wt-control {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 70rpx;
  flex: 1;
  padding: 0 8rpx;
  border: 1rpx solid var(--line);
  border-radius: 14rpx;
  color: var(--ink-2);
  font-size: 21rpx;
  font-weight: 700;
  background: var(--panel-strong);
}

.wt-control.is-primary {
  border-color: transparent;
  color: #fffaf3;
  background: var(--accent);
}

.wt-control.is-playing {
  border-color: rgba(91, 200, 183, 0.5);
  color: var(--teal-deep);
  background: var(--teal-soft);
}

.wt-control.is-disabled {
  opacity: 0.36;
}

/* H5/宽屏使用居中推理弹窗；手机端保持全屏面板。 */
@media (min-width: 768px) {
  .wt-root {
    padding: 28px;
    box-sizing: border-box;
  }

  .wt-panel {
    width: 100%;
    max-width: 720px;
    height: 88vh;
    max-height: 900px;
    border-radius: 26px;
    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.3);
  }
}
</style>
