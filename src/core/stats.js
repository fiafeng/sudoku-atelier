import * as Game from './game-api.js';

export const DAILY_HARD_RULES = Object.freeze([
  Object.freeze({ diagonal: true, antiKnight: true }),
  Object.freeze({ diagonal: true, antiKing: true }),
  Object.freeze({ diagonal: true, nonConsecutive: true }),
  Object.freeze({ antiKnight: true, antiKing: true }),
  Object.freeze({ antiKnight: true, nonConsecutive: true }),
  Object.freeze({ antiKing: true, nonConsecutive: true }),
  Object.freeze({ antiKnight: true, antiKing: true, nonConsecutive: true }),
]);

export function formatTime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  const pad = (value) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${pad(minutes)}:${pad(rest)}`;
}

export function localDateString(date) {
  const current = date || new Date();
  const year = current.getFullYear();
  const month = String(current.getMonth() + 1).padStart(2, '0');
  const day = String(current.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function dateStringToDayNumber(dateString) {
  const parts = String(dateString || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return NaN;
  return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86400000);
}

function hashString32(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function dailyConfigForDate(dateString) {
  const parts = String(dateString).split('-').map(Number);
  const localDate = new Date(parts[0], parts[1] - 1, parts[2]);
  const weekDay = localDate.getDay();
  let rules = {};
  let difficulty = 'medium';
  if (weekDay === 0) {
    rules = {};
    difficulty = 'expert';
  } else if (weekDay === 1) {
    rules = {};
  } else if (weekDay === 2) {
    rules = { diagonal: true };
  } else if (weekDay === 3) {
    rules = { antiKnight: true };
  } else if (weekDay === 4) {
    rules = { antiKing: true };
  } else if (weekDay === 5) {
    rules = { nonConsecutive: true };
  } else {
    let dayNumber = dateStringToDayNumber(dateString);
    if (!Number.isFinite(dayNumber)) dayNumber = 0;
    const index = ((dayNumber % DAILY_HARD_RULES.length) + DAILY_HARD_RULES.length) % DAILY_HARD_RULES.length;
    rules = DAILY_HARD_RULES[index];
    difficulty = 'hard';
  }
  return {
    date: dateString,
    rules: Game.normalizeRules(rules),
    difficulty,
    seed: hashString32(`sudoku-atelier-daily-v1|${dateString}`),
  };
}

export function ruleKeyForRules(rules) {
  if (rules && rules.variant) return `variant:${rules.variant}`;
  const keys = Game.activeRuleKeys(rules || {});
  return keys.length === 0 ? 'standard' : keys.join('+');
}

export function ruleLabelForKey(key) {
  if (!key || key === 'standard') return '标准';
  if (String(key).startsWith('variant:')) {
    const variantKey = String(key).slice('variant:'.length);
    const definition = Game.VARIANT_DEFINITIONS[variantKey];
    return definition ? definition.label : variantKey;
  }
  return String(key).split('+').map((part) => {
    const meta = Game.ruleMeta(part);
    return meta ? meta.label : part;
  }).join(' · ');
}

function finiteNonNegative(value) {
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

function createEmptyStatsGroup() {
  return {
    solved: 0,
    bestTime: null,
    totalTime: 0,
    hints: 0,
    mistakes: 0,
    challengeSolved: 0,
  };
}

export function createEmptyStats() {
  return {
    version: 1,
    totalSolved: 0,
    totalTime: 0,
    totalHints: 0,
    totalMistakes: 0,
    challengeSolved: 0,
    byDifficulty: {},
    byRules: {},
    byCombo: {},
    daily: {
      lastDate: null,
      streak: 0,
      longest: 0,
      completed: {},
    },
  };
}

function normalizeStatsGroup(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    solved: Math.floor(finiteNonNegative(raw.solved)),
    bestTime: Number.isFinite(raw.bestTime) && raw.bestTime >= 0 ? raw.bestTime : null,
    totalTime: finiteNonNegative(raw.totalTime),
    hints: Math.floor(finiteNonNegative(raw.hints)),
    mistakes: Math.floor(finiteNonNegative(raw.mistakes)),
    challengeSolved: Math.floor(finiteNonNegative(raw.challengeSolved)),
  };
}

function normalizeStatsMap(raw) {
  const result = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const [key, value] of Object.entries(raw)) {
    const group = normalizeStatsGroup(value);
    if (group) result[key] = group;
  }
  return result;
}

function normalizeDailyStats(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const completed = {};
  if (source.completed && typeof source.completed === 'object') {
    for (const [date, value] of Object.entries(source.completed)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !value || typeof value !== 'object') continue;
      completed[date] = {
        time: Math.max(0, Math.round(finiteNonNegative(value.time))),
        hints: Math.floor(finiteNonNegative(value.hints)),
        mistakes: Math.floor(finiteNonNegative(value.mistakes)),
        challenge: Boolean(value.challenge),
      };
    }
  }
  const dates = Object.keys(completed).sort();
  while (dates.length > 366) delete completed[dates.shift()];
  return {
    lastDate: typeof source.lastDate === 'string' ? source.lastDate : null,
    streak: Math.floor(finiteNonNegative(source.streak)),
    longest: Math.floor(finiteNonNegative(source.longest)),
    completed,
  };
}

export function normalizeStats(data) {
  if (!data || data.version !== 1) return createEmptyStats();
  return {
    version: 1,
    totalSolved: Math.floor(finiteNonNegative(data.totalSolved)),
    totalTime: finiteNonNegative(data.totalTime),
    totalHints: Math.floor(finiteNonNegative(data.totalHints)),
    totalMistakes: Math.floor(finiteNonNegative(data.totalMistakes)),
    challengeSolved: Math.floor(finiteNonNegative(data.challengeSolved)),
    byDifficulty: normalizeStatsMap(data.byDifficulty),
    byRules: normalizeStatsMap(data.byRules),
    byCombo: normalizeStatsMap(data.byCombo),
    daily: normalizeDailyStats(data.daily),
  };
}

function ensureStatsGroup(map, key) {
  if (!map[key]) map[key] = createEmptyStatsGroup();
  return map[key];
}

function updateStatsGroup(group, entry) {
  group.solved += 1;
  group.totalTime += entry.time;
  group.hints += entry.hints;
  group.mistakes += entry.mistakes;
  if (entry.challenge) group.challengeSolved += 1;
  if (group.bestTime === null || entry.time < group.bestTime) group.bestTime = entry.time;
}

function recordDailyCompletion(daily, dateString, entry) {
  if (!dateString || daily.completed[dateString]) return;
  daily.completed[dateString] = {
    time: entry.time,
    hints: entry.hints,
    mistakes: entry.mistakes,
    challenge: entry.challenge,
  };
  const dayNumber = dateStringToDayNumber(dateString);
  const lastDate = daily.lastDate;
  const lastDay = lastDate ? dateStringToDayNumber(lastDate) : null;
  if (Number.isFinite(dayNumber)) {
    if (lastDay === null || !Number.isFinite(lastDay)) {
      daily.streak = 1;
      daily.lastDate = dateString;
    } else if (dayNumber > lastDay) {
      daily.streak = dayNumber === lastDay + 1 ? daily.streak + 1 : 1;
      daily.lastDate = dateString;
    } else if (dayNumber === lastDay) {
      daily.lastDate = dateString;
    }
    daily.longest = Math.max(daily.longest, daily.streak);
  }
  const dates = Object.keys(daily.completed).sort();
  while (dates.length > 366) delete daily.completed[dates.shift()];
}

/**
 * Adds one completed solve to the supplied stats object. The caller owns
 * persistence and must invoke this exactly once for each solved game.
 */
export function recordSolveStats(stats, state, options) {
  if (!stats || !state || !state.hasGame) return;
  const opts = options || {};
  const time = Math.max(0, Math.round(state.elapsed || 0));
  const ruleKey = ruleKeyForRules(state.rules);
  const difficulty = state.difficulty;
  const entry = {
    time,
    hints: Math.floor(finiteNonNegative(state.hints)),
    mistakes: Math.floor(finiteNonNegative(state.mistakes)),
    challenge: Boolean(opts.challenge),
  };

  stats.totalSolved += 1;
  stats.totalTime += time;
  stats.totalHints += entry.hints;
  stats.totalMistakes += entry.mistakes;
  if (entry.challenge) stats.challengeSolved += 1;
  updateStatsGroup(ensureStatsGroup(stats.byDifficulty, difficulty), entry);
  updateStatsGroup(ensureStatsGroup(stats.byRules, ruleKey), entry);
  updateStatsGroup(ensureStatsGroup(stats.byCombo, `${difficulty}::${ruleKey}`), entry);
  if (state.dailyDate) recordDailyCompletion(stats.daily, state.dailyDate, entry);
}

export function formatTimestamp(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
