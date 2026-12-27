<template>
  <BottomSheet
    :visible="visible"
    title="战绩统计"
    subtitle="成绩只保存在本机，按难度与规则组合汇总。"
    kicker="PROGRESS"
    @close="$emit('close')"
  >
    <view class="stat-summary">
      <view v-for="card in summaryCards" :key="card.label" class="stat-card">
        <text class="stat-label">{{ card.label }}</text>
        <text class="stat-value">{{ card.value }}</text>
      </view>
    </view>

    <view class="stats-section">
      <view class="stats-section-head">
        <text class="stats-section-title">每日一题</text>
        <view
          class="mini-button"
          :class="{ 'is-disabled': dailyDisabled }"
          hover-class="is-pressed"
          @tap="$emit('daily')"
        >{{ dailyButtonLabel }}</view>
      </view>
      <view class="stat-summary stats-daily-grid">
        <view v-for="card in dailyCards" :key="card.label" class="stat-card">
          <text class="stat-label">{{ card.label }}</text>
          <text class="stat-value">{{ card.value }}</text>
        </view>
      </view>
      <DailyCalendar :completed="stats.daily.completed" :today="today" />
      <text class="stats-note">每天完成当日一题会延续连击；挑战模式同样计入。{{ todayLabel }}</text>
    </view>

    <view class="stats-section">
      <text class="stats-section-title">成就</text>
      <AchievementsGrid :stats="stats" />
    </view>

    <view class="stats-section">
      <text class="stats-section-title">按难度</text>
      <view v-if="difficultyRows.length" class="stats-table">
        <view v-for="row in difficultyRows" :key="row.key" class="stats-row">
          <view class="stats-row-main">
            <text class="stats-row-name">{{ row.label }}</text>
            <text class="stats-row-time">{{ row.time }}</text>
          </view>
          <view class="stats-row-meta">
            <text>完成 {{ row.solved }} 局</text>
            <text>挑战 {{ row.challenge }}</text>
          </view>
        </view>
      </view>
      <text v-else class="stats-empty">还没有完成记录。</text>
    </view>

    <view class="stats-section">
      <text class="stats-section-title">按玩法</text>
      <view v-if="ruleRows.length" class="stats-table">
        <view v-for="row in ruleRows" :key="row.key" class="stats-row">
          <view class="stats-row-main">
            <text class="stats-row-name">{{ row.label }}</text>
            <text class="stats-row-time">{{ row.time }}</text>
          </view>
          <view class="stats-row-meta">
            <text>完成 {{ row.solved }} 局</text>
            <text>提示 {{ row.hints }} · 错误 {{ row.mistakes }}</text>
          </view>
        </view>
      </view>
      <text v-else class="stats-empty">还没有可统计的玩法记录。</text>
    </view>

    <view v-if="comboRows.length" class="stats-section">
      <text class="stats-section-title">详细组合</text>
      <view class="stats-table">
        <view v-for="row in comboRows" :key="row.key" class="stats-row">
          <view class="stats-row-main">
            <text class="stats-row-name">{{ row.difficulty }} · {{ row.rule }}</text>
            <text class="stats-row-time">{{ row.time }}</text>
          </view>
          <view class="stats-row-meta">
            <text>完成 {{ row.solved }} 局</text>
            <text>提示 {{ row.hints }} · 错误 {{ row.mistakes }}</text>
          </view>
        </view>
      </view>
    </view>
  </BottomSheet>
</template>

<script setup>
import { computed } from 'vue';
import BottomSheet from './BottomSheet.vue';
import DailyCalendar from './DailyCalendar.vue';
import AchievementsGrid from './AchievementsGrid.vue';
import * as Game from '../core/game-api.js';
import { formatTime, ruleLabelForKey } from '../core/stats.js';

const props = defineProps({
  visible: Boolean,
  stats: { type: Object, required: true },
  today: { type: String, default: '' },
  dailyButtonLabel: { type: String, default: '开始今日一题' },
  dailyDisabled: Boolean,
});

defineEmits(['close', 'daily']);

const summaryCards = computed(() => [
  { label: '完成局数', value: String(props.stats.totalSolved) },
  { label: '累计用时', value: props.stats.totalSolved > 0 ? formatTime(props.stats.totalTime) : '—' },
  { label: '提示总数', value: String(props.stats.totalHints) },
  { label: '错误总数', value: String(props.stats.totalMistakes) },
  { label: '挑战完成', value: String(props.stats.challengeSolved) },
  { label: '最长每日连击', value: `${props.stats.daily.longest} 天` },
]);

const dailyCards = computed(() => [
  { label: '当前连击', value: `${props.stats.daily.streak} 天` },
  { label: '最长连击', value: `${props.stats.daily.longest} 天` },
]);

const todayLabel = computed(() => {
  if (!props.today) return '';
  return props.stats.daily.completed[props.today] ? `今日 ${props.today} 已完成。` : `今日 ${props.today} 尚未完成。`;
});

const difficultyRows = computed(() => {
  const rows = Object.values(Game.DIFFICULTIES).map((meta) => {
    const group = props.stats.byDifficulty[meta.key];
    return {
      key: meta.key,
      label: meta.label,
      solved: group ? group.solved : 0,
      challenge: group ? group.challengeSolved : 0,
      time: group && group.bestTime !== null ? `最佳 ${formatTime(group.bestTime)}` : '—',
    };
  });
  const custom = props.stats.byDifficulty.custom;
  if (custom && custom.solved > 0) {
    rows.push({
      key: 'custom',
      label: '自定义',
      solved: custom.solved,
      challenge: custom.challengeSolved,
      time: custom.bestTime !== null ? `最佳 ${formatTime(custom.bestTime)}` : '—',
    });
  }
  return rows;
});

const ruleRows = computed(() => Object.entries(props.stats.byRules)
  .filter(([, group]) => group && group.solved > 0)
  .sort((a, b) => b[1].solved - a[1].solved || b[1].totalTime - a[1].totalTime)
  .map(([key, group]) => ({
    key,
    label: ruleLabelForKey(key),
    solved: group.solved,
    hints: group.hints,
    mistakes: group.mistakes,
    time: group.bestTime !== null ? `最佳 ${formatTime(group.bestTime)}` : '—',
  })));

const comboRows = computed(() => Object.entries(props.stats.byCombo)
  .filter(([, group]) => group && group.solved > 0)
  .sort((a, b) => b[1].solved - a[1].solved || b[1].totalTime - a[1].totalTime)
  .slice(0, 20)
  .map(([key, group]) => {
    const [difficultyKey, ruleKey] = key.split('::');
    const difficulty = Game.DIFFICULTIES[difficultyKey];
    return {
      key,
      difficulty: difficulty ? difficulty.label : '自定义',
      rule: ruleLabelForKey(ruleKey),
      solved: group.solved,
      hints: group.hints,
      mistakes: group.mistakes,
      time: group.bestTime !== null ? `最佳 ${formatTime(group.bestTime)}` : '—',
    };
  }));
</script>

<style scoped>
.stat-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}

.stat-card {
  display: flex;
  flex: 1 1 calc(33.333% - 8rpx);
  flex-direction: column;
  min-width: 150rpx;
  padding: 18rpx;
  border: 1rpx solid var(--line);
  border-radius: 16rpx;
  background: var(--panel-soft);
}

.stat-label {
  color: var(--muted);
  font-size: 20rpx;
  line-height: 1.35;
}

.stat-value {
  margin-top: 8rpx;
  color: var(--ink);
  font-family: Cambria, "Songti SC", "SimSun", Georgia, serif;
  font-size: 32rpx;
  font-weight: 800;
  line-height: 1.15;
}

.stats-section {
  margin-top: 30rpx;
}

.stats-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 14rpx;
}

.stats-section-title {
  display: block;
  color: var(--ink);
  font-size: 26rpx;
  font-weight: 800;
}

.stats-daily-grid {
  margin-top: 6rpx;
}

.stats-note {
  display: block;
  margin-top: 12rpx;
  color: var(--muted);
  font-size: 21rpx;
  line-height: 1.55;
}

.stats-table {
  overflow: hidden;
  border: 1rpx solid var(--line);
  border-radius: 16rpx;
  background: var(--panel-soft);
}

.stats-row {
  padding: 18rpx 20rpx;
  border-bottom: 1rpx solid var(--line);
}

.stats-row:last-child {
  border-bottom: 0;
}

.stats-row-main {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16rpx;
}

.stats-row-name {
  color: var(--ink);
  font-size: 23rpx;
  font-weight: 700;
  line-height: 1.4;
}

.stats-row-time {
  flex: none;
  color: var(--teal-deep);
  font-size: 21rpx;
  font-weight: 700;
}

.stats-row-meta {
  display: flex;
  justify-content: space-between;
  gap: 16rpx;
  margin-top: 6rpx;
  color: var(--muted);
  font-size: 20rpx;
  line-height: 1.4;
}

.stats-empty {
  display: block;
  padding: 22rpx;
  border: 1rpx dashed var(--line-strong);
  border-radius: 16rpx;
  color: var(--muted);
  font-size: 22rpx;
  text-align: center;
  background: var(--panel-soft);
}

.mini-button {
  padding: 10rpx 18rpx;
  border: 1rpx solid var(--line);
  border-radius: 999rpx;
  color: var(--teal-deep);
  font-size: 21rpx;
  font-weight: 700;
  line-height: 1.2;
  background: var(--panel-strong);
}

.mini-button.is-disabled {
  opacity: 0.36;
}
</style>
