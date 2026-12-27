<template>
  <view class="achievements">
    <view class="achievements-head">
      <text class="achievements-count">已解锁 {{ result.unlockedCount }} / {{ result.totalCount }}</text>
      <text class="achievements-hint">完成对局后自动点亮</text>
    </view>
    <view class="achievement-grid">
      <view
        v-for="item in result.achievements"
        :key="item.id"
        class="achievement-card"
        :class="{ 'is-unlocked': item.unlocked }"
      >
        <view class="achievement-icon">{{ item.icon }}</view>
        <view class="achievement-copy">
          <text class="achievement-title">{{ item.title }}</text>
          <text class="achievement-description">{{ item.description }}</text>
          <text class="achievement-progress">
            {{ item.unlocked ? '已解锁' : item.progressText }}<text v-if="item.detail"> · {{ item.detail }}</text>
          </text>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue';
import { buildAchievements } from '../core/achievements.js';

const props = defineProps({
  stats: { type: Object, required: true },
});

const result = computed(() => buildAchievements(props.stats));
</script>

<style scoped>
.achievements-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12rpx;
  margin-bottom: 10rpx;
}

.achievements-count {
  color: var(--teal-deep);
  font-size: 20rpx;
  font-weight: 800;
}

.achievements-hint {
  color: var(--muted);
  font-size: 18rpx;
}

.achievement-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}

.achievement-card {
  display: flex;
  gap: 12rpx;
  padding: 14rpx;
  border: 1rpx solid var(--line);
  border-radius: 14rpx;
  background: var(--panel-soft);
  opacity: 0.62;
}

.achievement-card.is-unlocked {
  border-color: rgba(30, 114, 103, 0.36);
  background: var(--teal-tint);
  opacity: 1;
}

.achievement-icon {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 52rpx;
  height: 52rpx;
  border-radius: 50%;
  color: var(--muted);
  font-family: Cambria, "Songti SC", "SimSun", Georgia, serif;
  font-size: 21rpx;
  font-weight: 800;
  background: var(--panel-strong);
}

.achievement-card.is-unlocked .achievement-icon {
  color: #fffaf3;
  background: var(--teal);
}

.achievement-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.achievement-title {
  color: var(--ink);
  font-size: 21rpx;
  font-weight: 800;
  line-height: 1.35;
}

.achievement-description {
  margin-top: 4rpx;
  color: var(--muted);
  font-size: 17rpx;
  line-height: 1.4;
}

.achievement-progress {
  margin-top: 6rpx;
  color: var(--teal-deep);
  font-size: 17rpx;
  font-weight: 700;
  line-height: 1.35;
}
</style>
