<template>
  <view class="calendar">
    <view class="calendar-head">
      <view class="calendar-nav" :class="{ 'is-disabled': !canPrev }" hover-class="is-pressed" @tap="goPrev">‹</view>
      <view class="calendar-title-wrap">
        <text class="calendar-title">{{ monthLabel }}</text>
        <text v-if="!isCurrentMonth" class="calendar-today-link" hover-class="is-pressed" @tap="goToday">回到本月</text>
      </view>
      <view class="calendar-nav" :class="{ 'is-disabled': !canNext }" hover-class="is-pressed" @tap="goNext">›</view>
    </view>

    <view class="calendar-weekdays">
      <text v-for="label in weekdays" :key="label" class="calendar-weekday">{{ label }}</text>
    </view>

    <view class="calendar-weeks">
      <view v-for="(week, weekIndex) in weeks" :key="weekIndex" class="calendar-week">
        <view
          v-for="(day, dayIndex) in week"
          :key="dayIndex"
          class="calendar-cell"
          :class="{
            'is-blank': !day.inMonth,
            'is-complete': day.completed,
            'is-today': day.isToday,
            'is-selected': selectedDate === day.date,
          }"
          @tap="selectDay(day)"
        >
          <text v-if="day.day" class="calendar-day-number">{{ day.day }}</text>
          <text v-if="day.completed" class="calendar-mark" :class="{ 'is-challenge': day.detail && day.detail.challenge }"></text>
        </view>
      </view>
    </view>

    <view class="calendar-foot">
      <text class="calendar-month-count">本月完成 {{ monthCount }} 天</text>
      <view class="calendar-legend">
        <view class="calendar-legend-item"><text class="legend-dot"></text><text>完成</text></view>
        <view class="calendar-legend-item"><text class="legend-ring"></text><text>今天</text></view>
        <view class="calendar-legend-item"><text class="legend-dot is-challenge"></text><text>挑战</text></view>
      </view>
    </view>

    <view v-if="selectedDay" class="calendar-detail">
      <text class="calendar-detail-title">{{ selectedDay.date }}</text>
      <text class="calendar-detail-copy">{{ selectedDay.detailCopy }}</text>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { buildMonthWeeks, monthCompletionCount, parseDateKey, WEEKDAY_LABELS } from '../core/calendar.js';
import { formatTime } from '../core/stats.js';

const props = defineProps({
  completed: { type: Object, default: () => ({}) },
  today: { type: String, default: '' },
});

const weekdays = WEEKDAY_LABELS;

function currentDateParts() {
  const parsed = parseDateKey(props.today);
  if (parsed) return parsed;
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

const initial = currentDateParts();
const viewYear = ref(initial.year);
const viewMonth = ref(initial.month);
const selectedDate = ref('');

const todayParts = computed(() => currentDateParts());
const weeks = computed(() => buildMonthWeeks(viewYear.value, viewMonth.value, props.completed, props.today));
const monthCount = computed(() => monthCompletionCount(viewYear.value, viewMonth.value, props.completed));
const monthLabel = computed(() => `${viewYear.value} 年 ${viewMonth.value} 月`);
const isCurrentMonth = computed(() => viewYear.value === todayParts.value.year && viewMonth.value === todayParts.value.month);
const canPrev = computed(() => true);
const canNext = computed(() => !isCurrentMonth.value);

const selectedDay = computed(() => {
  if (!selectedDate.value) return null;
  const detail = props.completed && props.completed[selectedDate.value];
  if (!detail) return null;
  const parts = selectedDate.value.split('-');
  return {
    date: `${parts[0]}-${parts[1]}-${parts[2]}`,
    detailCopy: `${detail.challenge ? '挑战模式 · ' : ''}用时 ${formatTime(detail.time)} · 提示 ${detail.hints || 0} · 错误 ${detail.mistakes || 0}`,
  };
});

function clearSelection() {
  selectedDate.value = '';
}

function shift(delta) {
  const date = new Date(viewYear.value, viewMonth.value - 1 + delta, 1);
  viewYear.value = date.getFullYear();
  viewMonth.value = date.getMonth() + 1;
  clearSelection();
}

function goPrev() {
  if (canPrev.value) shift(-1);
}

function goNext() {
  if (canNext.value) shift(1);
}

function goToday() {
  const current = todayParts.value;
  viewYear.value = current.year;
  viewMonth.value = current.month;
  clearSelection();
}

function selectDay(day) {
  if (!day || !day.inMonth || !day.completed) return;
  if (selectedDate.value === day.date) clearSelection();
  else selectedDate.value = day.date;
}

watch(() => props.today, (next, previous) => {
  if (next && next !== previous) {
    const wasCurrent = viewYear.value === parseDateKey(previous || '')?.year && viewMonth.value === parseDateKey(previous || '')?.month;
    if (wasCurrent) goToday();
  }
});
</script>

<style scoped>
.calendar {
  margin-top: 14rpx;
  padding: 16rpx;
  border: 1rpx solid var(--line);
  border-radius: 16rpx;
  background: var(--panel-soft);
}

.calendar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.calendar-title-wrap {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
}

.calendar-title {
  color: var(--ink);
  font-size: 23rpx;
  font-weight: 800;
}

.calendar-today-link {
  color: var(--teal-deep);
  font-size: 19rpx;
  font-weight: 700;
}

.calendar-nav {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52rpx;
  height: 52rpx;
  border-radius: 50%;
  color: var(--teal-deep);
  font-size: 40rpx;
  line-height: 1;
  background: var(--panel-strong);
}

.calendar-nav.is-disabled {
  opacity: 0.28;
}

.calendar-weekdays,
.calendar-week {
  display: flex;
}

.calendar-weekdays {
  margin-top: 12rpx;
}

.calendar-weekday {
  flex: 1;
  color: var(--muted);
  font-size: 18rpx;
  text-align: center;
}

.calendar-week {
  margin-top: 4rpx;
}

.calendar-cell {
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  height: 56rpx;
  border-radius: 12rpx;
}

.calendar-cell.is-blank {
  pointer-events: none;
}

.calendar-cell.is-complete {
  background: var(--teal-soft);
}

.calendar-cell.is-today {
  box-shadow: inset 0 0 0 2rpx var(--accent);
}

.calendar-cell.is-selected {
  box-shadow: inset 0 0 0 3rpx var(--teal-deep);
}

.calendar-day-number {
  color: var(--ink-soft);
  font-family: Cambria, "Songti SC", "SimSun", Georgia, serif;
  font-size: 21rpx;
  font-weight: 700;
}

.calendar-cell.is-complete .calendar-day-number {
  color: var(--teal-deep);
}

.calendar-mark {
  position: absolute;
  bottom: 5rpx;
  left: 50%;
  width: 8rpx;
  height: 8rpx;
  border-radius: 50%;
  background: var(--teal);
  transform: translateX(-50%);
}

.calendar-mark.is-challenge {
  background: var(--accent);
}

.calendar-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
  margin-top: 12rpx;
  padding-top: 12rpx;
  border-top: 1rpx solid var(--line);
}

.calendar-month-count {
  color: var(--ink-soft);
  font-size: 19rpx;
  font-weight: 700;
}

.calendar-legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6rpx 12rpx;
}

.calendar-legend-item {
  display: flex;
  align-items: center;
  gap: 6rpx;
  color: var(--muted);
  font-size: 17rpx;
}

.legend-dot {
  width: 9rpx;
  height: 9rpx;
  border-radius: 50%;
  background: var(--teal);
}

.legend-dot.is-challenge {
  background: var(--accent);
}

.legend-ring {
  width: 13rpx;
  height: 13rpx;
  border: 2rpx solid var(--accent);
  border-radius: 50%;
}

.calendar-detail {
  margin-top: 12rpx;
  padding: 12rpx 14rpx;
  border-radius: 12rpx;
  background: var(--panel-strong);
}

.calendar-detail-title {
  display: block;
  color: var(--ink);
  font-size: 20rpx;
  font-weight: 800;
}

.calendar-detail-copy {
  display: block;
  margin-top: 4rpx;
  color: var(--muted);
  font-size: 19rpx;
  line-height: 1.45;
}
</style>
