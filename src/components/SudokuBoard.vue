<template>
  <view class="board-wrap">
    <view
      class="board"
      :class="{ 'is-readonly': disabled }"
      role="grid"
      aria-label="数独棋盘"
      :aria-disabled="disabled ? 'true' : 'false'"
      aria-rowcount="9"
      aria-colcount="9"
    >
      <view
        v-for="(value, index) in values"
        :key="index"
        class="cell"
        :class="[cellClasses[index], gridClass(index), { 'has-cage': cageSum(index) !== undefined }]"
        :hover-class="disabled ? 'none' : 'cell-tap'"
        role="gridcell"
        :tabindex="cellTabIndex(index)"
        :aria-label="cellAriaLabel(index)"
        :aria-selected="cellSelected(index) ? 'true' : 'false'"
        @tap="onCellTap(index)"
        @keydown="onCellKeydown($event, index)"
      >
        <text v-if="cageSum(index) !== undefined" class="cage-sum">{{ cageSum(index) }}</text>
        <text v-if="value !== 0" class="value">{{ value }}</text>
        <view v-else-if="displayMasks[index] !== 0" class="notes">
          <text
            v-for="digit in digits"
            :key="digit"
            class="note"
            :class="noteClass(index, digit)"
          >{{ digit }}</text>
        </view>
      </view>

      <view class="overlay" aria-hidden="true">
        <view
          v-for="(box, index) in overlay.boxes"
          :key="`box-${index}`"
          class="overlay-window"
          :style="box.style"
        ></view>
        <view
          v-for="(line, index) in overlay.lines"
          :key="`line-${index}`"
          class="overlay-line"
          :class="line.className"
          :style="line.style"
        ></view>
        <view
          v-for="(dot, index) in overlay.dots"
          :key="`dot-${index}`"
          class="overlay-dot"
          :class="`is-${dot.kind || 'white'}`"
          :style="dot.style"
        ></view>
      </view>
    </view>
  </view>
</template>

<script setup>
const props = defineProps({
  values: {
    type: Array,
    default: () => new Array(81).fill(0),
  },
  displayMasks: {
    type: Array,
    default: () => new Array(81).fill(0),
  },
  cellClasses: {
    type: Array,
    default: () => new Array(81).fill(''),
  },
  pickMasks: {
    type: Array,
    default: () => new Array(81).fill(0),
  },
  cutMasks: {
    type: Array,
    default: () => new Array(81).fill(0),
  },
  overlay: {
    type: Object,
    default: () => ({ boxes: [], lines: [], dots: [], cageSums: {} }),
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  active: {
    type: Number,
    default: -1,
  },
});

const emit = defineEmits(['cell']);
const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function onCellTap(index) {
  if (props.disabled) return;
  emit('cell', index);
}

function onCellKeydown(event, index) {
  if (props.disabled) return;
  if (event && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    emit('cell', index);
  }
}

function cellClassTokens(index) {
  return String((props.cellClasses || [])[index] || '').split(/\s+/).filter(Boolean);
}

function cellSelected(index) {
  return cellClassTokens(index).includes('is-selected');
}

function cellTabIndex(index) {
  if (props.disabled) return -1;
  if (Number.isInteger(props.active) && props.active >= 0) return props.active === index ? 0 : -1;
  return index === 0 ? 0 : -1;
}

function candidateDigits(index) {
  const mask = Number(props.displayMasks[index] || 0);
  const result = [];
  for (let digit = 1; digit <= 9; digit += 1) {
    if (mask & (1 << (digit - 1))) result.push(digit);
  }
  return result;
}

function cellAriaLabel(index) {
  const row = Math.floor(index / 9) + 1;
  const col = (index % 9) + 1;
  const value = Number(props.values[index] || 0);
  const tokens = cellClassTokens(index);
  const flags = [];
  if (tokens.includes('is-conflict')) flags.push('冲突');
  if (tokens.includes('is-wrong')) flags.push('错误');
  if (cellSelected(index)) flags.push('已选中');
  let state = '空白';
  if (value) {
    state = `${tokens.includes('is-given') ? '已知' : '已填'} ${value}`;
  } else if (!props.disabled) {
    const candidates = candidateDigits(index);
    if (candidates.length) state = `空白，候选 ${candidates.join('、')}`;
  }
  return `第 ${row} 行第 ${col} 列，${state}${flags.length ? `，${flags.join('、')}` : ''}`;
}

function gridClass(index) {
  const row = Math.floor(index / 9);
  const col = index % 9;
  return {
    'is-box-right': col === 2 || col === 5,
    'is-box-bottom': row === 2 || row === 5,
    'is-last-col': col === 8,
    'is-last-row': row === 8,
  };
}

function noteClass(index, digit) {
  const bit = 1 << (digit - 1);
  const mask = props.displayMasks[index] || 0;
  return {
    on: Boolean(mask & bit),
    pick: Boolean((props.pickMasks[index] || 0) & bit),
    cut: Boolean((props.cutMasks[index] || 0) & bit),
  };
}

function cageSum(index) {
  const sums = props.overlay && props.overlay.cageSums;
  return sums ? sums[index] : undefined;
}
</script>

<style scoped>
.board-wrap {
  position: relative;
  width: 100%;
  height: 0;
  padding-bottom: 100%;
}

.board {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  flex-wrap: wrap;
  overflow: hidden;
  border: 3rpx solid var(--ink);
  border-radius: 12rpx;
  background-color: var(--cell-bg);
}

.cell {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 11.1111111111%;
  height: 11.1111111111%;
  border-right: 1rpx solid var(--line-cell);
  border-bottom: 1rpx solid var(--line-cell);
  color: var(--ink);
  outline: none;
  background-color: var(--cell-bg);
  font-family: Cambria, "Songti SC", "SimSun", Georgia, serif;
  line-height: 1;
  transition: background-color 0.14s ease, box-shadow 0.14s ease, color 0.14s ease;
}

.cell:focus-visible {
  z-index: 2;
  outline: 3rpx solid var(--accent);
  outline-offset: -3rpx;
}

.cell.is-box-right {
  border-right-width: 3rpx;
  border-right-color: var(--ink);
}

.cell.is-box-bottom {
  border-bottom-width: 3rpx;
  border-bottom-color: var(--ink);
}

.cell.is-last-col {
  border-right-width: 0;
}

.cell.is-last-row {
  border-bottom-width: 0;
}

.cell-tap {
  opacity: 0.72;
}

.cell.is-related {
  background-color: var(--cell-related);
}

.cell.is-same {
  background-color: var(--cell-same);
}

.cell.is-step-unit {
  background-color: var(--cell-unit);
}

.cell.is-diagonal {
  background-image: linear-gradient(135deg, var(--diagonal-mark) 0 7rpx, transparent 7rpx);
}

.cell.is-rule-peer {
  background-image: linear-gradient(var(--cell-rule-peer), var(--cell-rule-peer));
  box-shadow:
    inset 0 0 0 4rpx var(--rule-peer-ring),
    inset 0 0 28rpx var(--rule-peer-glow);
}

.cell.is-step-target {
  z-index: 1;
  box-shadow: inset 0 0 0 5rpx var(--teal);
}

.cell.is-multi {
  z-index: 1;
  background-color: var(--cell-multi);
  box-shadow: inset 0 0 0 3rpx var(--teal);
}

.cell.is-wrong {
  background-color: var(--cell-wrong);
}

.cell.is-conflict {
  background-color: var(--cell-conflict);
}

.cell.is-selected {
  z-index: 2;
  background-color: var(--cell-selected);
  box-shadow: inset 0 0 0 6rpx var(--accent);
}

.cell.is-given .value {
  color: var(--ink);
  font-weight: 800;
}

.cell.is-user .value {
  color: var(--user-digit);
  font-weight: 650;
}

.cell.is-manual::after {
  content: '';
  position: absolute;
  top: 4rpx;
  left: 4rpx;
  z-index: 2;
  width: 9rpx;
  height: 9rpx;
  border-radius: 50%;
  background: var(--teal);
  opacity: 0.9;
  pointer-events: none;
}

.cell.is-wrong .value {
  color: var(--warning);
}

.cell.is-conflict .value {
  color: var(--danger);
}

.value {
  position: relative;
  z-index: 1;
  font-size: 42rpx;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.cage-sum {
  position: absolute;
  top: 3rpx;
  left: 6rpx;
  z-index: 2;
  color: var(--accent-deep);
  font-family: "PingFang SC", "Microsoft YaHei UI", sans-serif;
  font-size: 17rpx;
  font-weight: 800;
  line-height: 1;
}

.notes {
  display: flex;
  flex-wrap: wrap;
  width: 100%;
  height: 100%;
}

.cell.has-cage .notes {
  padding-top: 14rpx;
}

.note {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 33.333333%;
  height: 33.333333%;
  color: var(--note);
  font-family: "PingFang SC", "Microsoft YaHei UI", sans-serif;
  font-size: 16rpx;
  font-weight: 600;
  line-height: 1;
  opacity: 0;
}

.note.on {
  opacity: 1;
}

.note.pick {
  color: var(--teal);
  font-weight: 800;
}

.note.cut {
  color: var(--danger);
  text-decoration: line-through;
}

.overlay {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 3;
  pointer-events: none;
}

.overlay-window {
  position: absolute;
  border: 3rpx dashed var(--teal);
  background-color: var(--teal-tint);
}

.overlay-line {
  position: absolute;
}

.overlay-line.is-region {
  background-color: var(--ink);
}

.overlay-line.is-cage {
  background-color: var(--accent);
}

.overlay-line.is-thermo {
  border-radius: 999rpx;
  background-color: var(--accent);
  opacity: 0.45;
}

.overlay-dot {
  position: absolute;
  width: 17rpx;
  height: 17rpx;
  border-radius: 50%;
  transform: translate(-50%, -50%);
}

.overlay-dot.is-white {
  border: 3rpx solid var(--dot-stroke);
  background-color: var(--white-dot);
}

.overlay-dot.is-black {
  background-color: var(--dot-stroke);
}

.overlay-dot.is-thermo {
  border: 4rpx solid var(--accent);
  background-color: var(--accent-soft);
  opacity: 0.35;
}

.board.is-readonly .cell {
  transition: none;
}
</style>
