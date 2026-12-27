import * as Game from './game-api.js';
import { formatTime, normalizeStats } from './stats.js';

function bestTime(stats) {
  let best = null;
  for (const group of Object.values(stats.byDifficulty || {})) {
    if (!group || group.bestTime === null || group.bestTime === undefined) continue;
    if (best === null || group.bestTime < best) best = group.bestTime;
  }
  return best;
}

function completedVariantCount(stats) {
  let count = 0;
  for (const key of Game.VARIANT_KEYS) {
    const group = stats.byRules && stats.byRules[`variant:${key}`];
    if (group && group.solved > 0) count += 1;
  }
  return count;
}

function completedRuleCount(stats) {
  let count = 0;
  const groups = stats.byRules || {};
  for (const ruleKey of Game.RULE_KEYS) {
    const done = Object.entries(groups).some(([key, group]) => (
      group && group.solved > 0 && String(key).split('+').includes(ruleKey)
    ));
    if (done) count += 1;
  }
  return count;
}

const DEFINITIONS = Object.freeze([
  {
    id: 'first-solve',
    title: '初出茅庐',
    icon: '1',
    description: '完成第一局数独。',
    target: 1,
    measure: (stats) => stats.totalSolved,
  },
  {
    id: 'ten-solves',
    title: '十局小成',
    icon: '10',
    description: '累计完成 10 局数独。',
    target: 10,
    measure: (stats) => stats.totalSolved,
  },
  {
    id: 'fifty-solves',
    title: '五十局',
    icon: '50',
    description: '累计完成 50 局数独。',
    target: 50,
    measure: (stats) => stats.totalSolved,
  },
  {
    id: 'hundred-solves',
    title: '百局斩',
    icon: '100',
    description: '累计完成 100 局数独。',
    target: 100,
    measure: (stats) => stats.totalSolved,
  },
  {
    id: 'daily-first',
    title: '每日打卡',
    icon: '日',
    description: '完成第一次每日一题。',
    target: 1,
    measure: (stats) => Object.keys(stats.daily.completed).length,
  },
  {
    id: 'daily-ten',
    title: '十日之约',
    icon: '十',
    description: '累计完成 10 天每日一题。',
    target: 10,
    measure: (stats) => Object.keys(stats.daily.completed).length,
  },
  {
    id: 'daily-streak-3',
    title: '三日连击',
    icon: '连',
    description: '每日一题连续完成 3 天。',
    target: 3,
    measure: (stats) => stats.daily.longest,
  },
  {
    id: 'daily-streak-7',
    title: '一周不辍',
    icon: '周',
    description: '每日一题连续完成 7 天。',
    target: 7,
    measure: (stats) => stats.daily.longest,
  },
  {
    id: 'daily-streak-30',
    title: '月度坚持',
    icon: '月',
    description: '每日一题连续完成 30 天。',
    target: 30,
    measure: (stats) => stats.daily.longest,
  },
  {
    id: 'challenge-first',
    title: '挑战者',
    icon: '挑',
    description: '挑战模式完成 1 局。',
    target: 1,
    measure: (stats) => stats.challengeSolved,
  },
  {
    id: 'challenge-ten',
    title: '无畏挑战',
    icon: '战',
    description: '挑战模式完成 10 局。',
    target: 10,
    measure: (stats) => stats.challengeSolved,
  },
  {
    id: 'extreme-first',
    title: '极限探索',
    icon: '极',
    description: '完成 1 局极限难度。',
    target: 1,
    measure: (stats) => {
      const group = stats.byDifficulty && stats.byDifficulty.extreme;
      return group ? group.solved : 0;
    },
  },
  {
    id: 'variant-all',
    title: '变体收藏家',
    icon: '变',
    description: '完成所有专项变体各至少一局。',
    target: Game.VARIANT_KEYS.length,
    measure: (stats) => completedVariantCount(stats),
  },
  {
    id: 'rules-all',
    title: '规则达人',
    icon: '规',
    description: '完成所有可叠加规则各至少一局。',
    target: Game.RULE_KEYS.length,
    measure: (stats) => completedRuleCount(stats),
  },
  {
    id: 'speed-two-minutes',
    title: '两分钟俱乐部',
    icon: '速',
    description: '任意难度最佳用时不超过 2 分钟。',
    target: 1,
    measure: (stats) => {
      const best = bestTime(stats);
      return best !== null && best <= 120 ? 1 : 0;
    },
    detail: (stats) => {
      const best = bestTime(stats);
      return best === null ? '还没有最佳成绩' : `最佳 ${formatTime(best)}`;
    },
  },
]);

export function buildAchievements(rawStats) {
  const stats = normalizeStats(rawStats);
  const achievements = DEFINITIONS.map((definition) => {
    const value = Math.max(0, Math.floor(Number(definition.measure(stats)) || 0));
    const target = definition.target;
    const unlocked = value >= target;
    return {
      id: definition.id,
      title: definition.title,
      icon: definition.icon,
      description: definition.description,
      unlocked,
      value: Math.min(value, target),
      target,
      progressText: unlocked ? '已解锁' : `${Math.min(value, target)} / ${target}`,
      detail: typeof definition.detail === 'function' ? definition.detail(stats) : '',
    };
  });
  return {
    achievements,
    unlockedCount: achievements.filter((item) => item.unlocked).length,
    totalCount: achievements.length,
  };
}
