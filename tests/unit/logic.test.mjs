import test from 'node:test';
import assert from 'node:assert/strict';

import * as Game from '../../src/core/game-api.js';
import {
  BACKUP_SCOPES,
  buildBackupDocument,
  parseBackupText,
  summarizeBackup,
  backupDownloadName,
  encodeBackupArchive,
  decodeBackupArchive,
  scopeSummary,
} from '../../src/core/backup.js';
import { explainCandidates, manualFillEntries, ruleReference } from '../../src/core/rule-explain.js';
import { createGameSavePayload } from '../../src/core/saved-game.js';
import { dailyConfigForDate, formatTime, createEmptyStats, recordSolveStats } from '../../src/core/stats.js';
import { buildShareUrl, parseShareUrl } from '../../src/core/transfer.js';
import { buildMonthWeeks, dateKey, monthCompletionCount, shiftMonth, WEEKDAY_LABELS } from '../../src/core/calendar.js';
import { buildAchievements } from '../../src/core/achievements.js';
import { filterLibraryEntries, parseLibraryTagInput, sanitizeLibraryTags } from '../../src/core/library.js';
import { buildVariantOverlay } from '../../src/core/overlay.js';
import { buildShareCardSvg, buildQrDataUrl } from '../../src/core/share-card.js';
import { buildWorksheetSvgPages } from '../../src/core/pdf-pages.js';
import { generatePuzzleWithRequirements, isLogicOnlyPuzzle } from '../../src/core/logic-generator.js';

function gameFromGenerated(generated) {
  return {
    hasGame: true,
    version: 1,
    puzzle: generated.puzzle.slice(),
    solution: generated.solution.slice(),
    rules: generated.rules,
    difficulty: generated.difficulty,
    clues: generated.clues,
    targetClues: generated.targetClues,
    customClues: false,
    values: generated.puzzle.slice(),
    notes: new Array(81).fill(0),
    hints: 0,
    mistakes: 0,
    elapsed: 0,
    paused: false,
    revealed: false,
    solved: false,
    dailyDate: null,
    libraryId: null,
    logicRating: 1,
  };
}

function reconstructUserBoard() {
  const values = new Array(81).fill(0);
  const givens = new Array(81).fill(0);
  const fixed = {
    0: 7, 7: 9, 16: 4, 23: 7, 27: 1, 43: 7, 52: 2, 58: 2, 61: 6, 74: 9,
  };
  for (const [index, value] of Object.entries(fixed)) {
    givens[Number(index)] = value;
    values[Number(index)] = value;
  }
  values[17] = 7; // R2C9 手动填写
  return { values, givens };
}

test('候选解释：R2C9=7 通过不连续规则排除 R1C9/R3C9 的 6 和 8', () => {
  const { values, givens } = reconstructUserBoard();
  const rules = Game.normalizeRules({ antiKnight: true, antiKing: true, nonConsecutive: true });
  const r1c9 = explainCandidates(values, rules, 8);
  const r3c9 = explainCandidates(values, rules, 26);

  assert.deepEqual(r1c9.candidates, [1, 2, 3, 5]);
  assert.deepEqual(r3c9.candidates, [1, 2, 3, 5]);
  assert.equal(r1c9.complete, true);
  assert.equal(r3c9.complete, true);

  const r1Reasons = Object.fromEntries(r1c9.eliminated.map((item) => [item.digit, item.reasons]));
  assert.ok(r1Reasons[6].some((reason) => reason.type === 'nonConsecutive' && reason.cell === 'R2C9'));
  assert.ok(r1Reasons[8].some((reason) => reason.type === 'nonConsecutive' && reason.cell === 'R2C9'));
  assert.ok(r1Reasons[8].some((reason) => reason.type === 'nonConsecutive' && reason.cell === 'R1C8'));
  assert.ok(r1Reasons[4].some((reason) => reason.type === 'antiKing' && reason.cell === 'R2C8'));

  const r3Reasons = Object.fromEntries(r3c9.eliminated.map((item) => [item.digit, item.reasons]));
  assert.ok(r3Reasons[6].some((reason) => reason.type === 'nonConsecutive' && reason.cell === 'R2C9'));
  assert.ok(r3Reasons[8].some((reason) => reason.type === 'nonConsecutive' && reason.cell === 'R2C9'));

  assert.deepEqual(manualFillEntries(values, givens), [{ index: 17, value: 7 }]);
  const reference = ruleReference(rules);
  assert.equal(reference[0].key, 'standard');
  assert.deepEqual(reference.slice(1).map((rule) => rule.label), ['马步数独', '国王数独', '不连续数独']);
});

test('候选解释：冲突盘面优雅降级，不打断规则面板', () => {
  const values = new Array(81).fill(0);
  values[0] = 1;
  values[1] = 1;
  assert.equal(explainCandidates(values, {}, 0).filled, 1);
  assert.equal(explainCandidates(values, {}, 2).unavailable, true);
});

test('分享链接 v2：不包含答案、元数据压缩，旧 v1 仍可读取', () => {
  const standard = Game.generatePuzzle({ rules: {}, difficulty: 'easy' });
  const base = 'https://example.com/sudoku/';
  const v2 = buildShareUrl({ ...standard, difficulty: 'easy' }, base);
  assert.match(v2, /[?&]v=2&/);
  assert.doesNotMatch(v2, /[?&]s=/);
  const parsedStandard = parseShareUrl(v2);
  assert.equal(parsedStandard.error, undefined);
  assert.deepEqual(parsedStandard.game.puzzle, standard.puzzle);
  assert.deepEqual(parsedStandard.game.solution, standard.solution);
  assert.equal(parsedStandard.game.difficulty, 'easy');

  const killer = Game.generatePuzzle({ rules: { variant: 'killer' }, difficulty: 'beginner' });
  const killerUrl = buildShareUrl({ ...killer, difficulty: 'beginner' }, base);
  assert.ok(killerUrl.length < 3000, `killer share URL should be compact, got ${killerUrl.length}`);
  const parsedKiller = parseShareUrl(killerUrl);
  assert.equal(parsedKiller.error, undefined);
  assert.equal(parsedKiller.game.rules.variant, 'killer');
  assert.equal(parsedKiller.game.rules.metaConstraints.length, killer.rules.metaConstraints.length);

  const legacy = `${base}?v=1&p=${standard.puzzle.join('')}&s=${standard.solution.join('')}&d=easy`;
  const parsedLegacy = parseShareUrl(legacy);
  assert.equal(parsedLegacy.error, undefined);
  assert.deepEqual(parsedLegacy.game.solution, standard.solution);
  assert.match(parseShareUrl(v2.replace('v=2', 'v=9')).error, /版本/);
});

test('完整备份：构建、校验和恢复摘要', () => {
  const game = Game.generatePuzzle({ rules: {}, difficulty: 'beginner' });
  const state = gameFromGenerated(game);
  state.elapsed = 123;
  const stats = createEmptyStats();
  stats.totalSolved = 1;
  const library = {
    version: 1,
    entries: [{
      id: 'one',
      name: '测试题',
      favorite: true,
      createdAt: 1,
      updatedAt: 2,
      game: createGameSavePayload(state),
    }],
  };
  const backup = buildBackupDocument({
    game: createGameSavePayload(state),
    prefs: { darkMode: true, autoCandidates: true },
    stats,
    library,
    daily: { version: 1, date: '2026-12-27', result: { puzzle: game.puzzle } },
  }, { appVersion: 'test' });
  const parsed = parseBackupText(JSON.stringify(backup));
  assert.equal(parsed.error, undefined);
  assert.deepEqual(parsed.summary, {
    hasGame: true,
    libraryCount: 1,
    solved: 1,
    dailyCount: 0,
    favoriteCount: 1,
  });
  assert.equal(parsed.backup.data.prefs.darkMode, true);
  assert.equal(parsed.backup.data.library.entries[0].name, '测试题');
  assert.match(backupDownloadName(new Date(2026, 0, 2, 3, 4, 5)), /20260102-030405\.json$/);

  assert.match(parseBackupText('{"kind":"puzzle"}').error, /不是/);
  assert.match(parseBackupText('{bad json').error, /无法解析/);
  assert.equal(summarizeBackup({}).hasGame, false);

  const encoded = encodeBackupArchive(backup);
  const decoded = decodeBackupArchive(encoded);
  assert.equal(decoded.error, undefined);
  assert.deepEqual(decoded.backup.data.game.puzzle, backup.data.game.puzzle);
  assert.equal(decoded.summary.libraryCount, 1);
  assert.match(decodeBackupArchive('not-an-archive').error, /损坏|无法解析/);
  assert.deepEqual(BACKUP_SCOPES, ['all', 'library', 'stats']);
  assert.deepEqual(scopeSummary(backup.data, 'library'), { label: '题库', libraryCount: 1 });
  assert.deepEqual(scopeSummary(backup.data, 'stats'), { label: '战绩与每日进度', solved: 1, dailyCount: 0 });
});

test('日历、成就与题库筛选逻辑', () => {
  const completed = {
    '2026-12-01': { time: 65, hints: 0, mistakes: 0, challenge: false },
    '2026-12-27': { time: 130, hints: 1, mistakes: 2, challenge: true },
  };
  const weeks = buildMonthWeeks(2026, 12, completed, '2026-12-27');
  assert.equal(WEEKDAY_LABELS.length, 7);
  assert.equal(weeks[0][0].day, 0);
  assert.equal(weeks[0][1].day, 1);
  assert.equal(weeks[3][6].date, '2026-12-27');
  assert.equal(weeks[3][6].isToday, true);
  assert.equal(weeks[3][6].completed, true);
  assert.equal(monthCompletionCount(2026, 12, completed), 2);
  assert.equal(dateKey(2026, 1, 2), '2026-01-02');
  assert.deepEqual(shiftMonth(2026, 12, 1), { year: 2027, month: 1 });
  assert.deepEqual(shiftMonth(2026, 1, -1), { year: 2025, month: 12 });

  const emptyAchievements = buildAchievements(createEmptyStats());
  assert.equal(emptyAchievements.unlockedCount, 0);
  const stats = createEmptyStats();
  stats.totalSolved = 10;
  stats.challengeSolved = 1;
  stats.daily.longest = 3;
  stats.daily.completed['2026-12-27'] = { time: 130, hints: 1, mistakes: 2, challenge: true };
  stats.byDifficulty.beginner = { solved: 1, bestTime: 95, totalTime: 95, hints: 0, mistakes: 0, challengeSolved: 0 };
  stats.byRules.standard = { solved: 10, bestTime: 95, totalTime: 900, hints: 0, mistakes: 0, challengeSolved: 1 };
  const achievements = buildAchievements(stats);
  const byId = Object.fromEntries(achievements.achievements.map((item) => [item.id, item]));
  assert.equal(byId['first-solve'].unlocked, true);
  assert.equal(byId['ten-solves'].unlocked, true);
  assert.equal(byId['daily-streak-3'].unlocked, true);
  assert.equal(byId['daily-streak-7'].unlocked, false);
  assert.equal(byId['speed-two-minutes'].unlocked, true);
  assert.equal(byId['variant-all'].target, Game.VARIANT_KEYS.length);
  assert.equal(byId['rules-all'].target, Game.RULE_KEYS.length);
  assert.equal(achievements.totalCount, 15);

  assert.deepEqual(sanitizeLibraryTags([' #竞速 ', '竞速', '', '每日', 'a', 'b', 'c', 'd']), ['竞速', '每日', 'a', 'b', 'c']);
  assert.deepEqual(parseLibraryTagInput('速度， 每日,速度'), ['速度', '每日']);
  const entries = [
    {
      id: '1', name: '每日一题 2026-12-27', favorite: true, done: true,
      tags: ['每日', '竞速'], difficultyKey: 'medium', difficultyLabel: '中等',
      ruleKey: 'standard', ruleLabel: '标准数独', meta: '中等 · 标准数独',
      logicKey: '1', logicLabel: '基础',
    },
    {
      id: '2', name: '杀手练习', favorite: false, done: false,
      tags: ['挑战'], difficultyKey: 'hard', difficultyLabel: '困难',
      ruleKey: 'variant:killer', ruleLabel: '杀手数独', meta: '困难 · 杀手数独',
      logicKey: '3', logicLabel: '高级',
    },
  ];
  assert.deepEqual(filterLibraryEntries(entries, { search: '杀手' }).map((item) => item.id), ['2']);
  assert.deepEqual(filterLibraryEntries(entries, { status: 'favorite' }).map((item) => item.id), ['1']);
  assert.deepEqual(filterLibraryEntries(entries, { status: 'active' }).map((item) => item.id), ['2']);
  assert.deepEqual(filterLibraryEntries(entries, { tag: '每日' }).map((item) => item.id), ['1']);
  assert.deepEqual(filterLibraryEntries(entries, { difficulty: 'hard', rule: 'variant:killer' }).map((item) => item.id), ['2']);
  assert.deepEqual(filterLibraryEntries(entries, { logic: '3' }).map((item) => item.id), ['2']);
});

test('统计与每日配置', () => {
  assert.equal(formatTime(3725), '1:02:05');
  assert.equal(dailyConfigForDate('2026-12-27').difficulty, 'expert');
  assert.equal(dailyConfigForDate('2026-12-28').difficulty, 'medium');
  assert.equal(dailyConfigForDate('2026-12-29').rules.diagonal, true);

  const game = Game.generatePuzzle({ rules: {}, difficulty: 'medium' });
  const state = gameFromGenerated(game);
  state.elapsed = 42;
  state.difficulty = 'medium';
  state.rules = Game.normalizeRules({});
  state.dailyDate = '2026-12-27';
  const stats = createEmptyStats();
  recordSolveStats(stats, state, { challenge: true });
  assert.equal(stats.totalSolved, 1);
  assert.equal(stats.challengeSolved, 1);
  assert.equal(stats.byDifficulty.medium.solved, 1);
  assert.equal(stats.byRules.standard.solved, 1);
  assert.equal(stats.daily.completed['2026-12-27'].time, 42);
  assert.equal(stats.daily.streak, 1);

  state.elapsed = 30;
  state.dailyDate = '2026-12-28';
  recordSolveStats(stats, state, {});
  assert.equal(stats.totalSolved, 2);
  assert.equal(stats.daily.streak, 2);
  assert.equal(stats.daily.longest, 2);
});

test('温度计与超数独：生成、覆盖层、候选解释、分享', () => {
  assert.ok(Game.VARIANT_KEYS.includes('thermo'));
  assert.ok(Game.VARIANT_KEYS.includes('hyper'));
  const thermo = Game.generatePuzzle({ rules: { variant: 'thermo' }, difficulty: 'medium' });
  const hyper = Game.generatePuzzle({ rules: { variant: 'hyper' }, difficulty: 'medium' });

  for (const generated of [thermo, hyper]) {
    assert.equal(Game.isSolved(generated.solution, generated.rules), true);
    assert.equal(Game.countSolutions(generated.puzzle, generated.rules, 2), 1);
    assert.equal(Game.difficultyMeta(generated.difficulty).key, 'medium');
    assert.equal(Game.isRuleCombinationValid(generated.rules), true);
  }
  assert.ok(thermo.rules.metaConstraints.length >= 2);
  assert.ok(buildVariantOverlay(thermo.rules).lines.length > 0);
  assert.ok(buildVariantOverlay(thermo.rules).dots.length > 0);
  assert.equal(buildVariantOverlay(hyper.rules).boxes.length, 4);
  assert.equal(Game.getCandidates(thermo.puzzle, thermo.rules).length, 81);

  const thermoRules = Game.normalizeRules({
    variant: 'thermo',
    metaConstraints: [{
      id: 't1',
      kind: 'thermometer',
      cells: [{ row: 0, column: 0 }, { row: 0, column: 1 }, { row: 0, column: 2 }],
    }],
  });
  const values = new Array(81).fill(0);
  values[0] = 5;
  const thermoExplanation = explainCandidates(values, thermoRules, 1);
  assert.equal(thermoExplanation.candidates.includes(4), false);
  const thermoReason = thermoExplanation.eliminated.find((item) => item.digit === 4).reasons;
  assert.ok(thermoReason.some((reason) => reason.type === 'thermo' && reason.cell === 'R1C1'));

  const killerRules = Game.normalizeRules({
    variant: 'killer',
    metaConstraints: [{
      id: 'c1',
      kind: 'cage-sum',
      sum: 3,
      uniqueDigits: true,
      cells: [{ row: 0, column: 0 }, { row: 0, column: 1 }],
    }],
  });
  const killerExplanation = explainCandidates(new Array(81).fill(0), killerRules, 1);
  assert.deepEqual(killerExplanation.candidates, [1, 2]);
  assert.equal(killerExplanation.complete, true);
  assert.ok(
    killerExplanation.eliminated.find((item) => item.digit === 9).reasons
      .some((reason) => reason.type === 'killer' && reason.text.includes('和 3')),
  );

  const hyperRules = Game.normalizeRules({ variant: 'hyper' });
  const hyperValues = new Array(81).fill(0);
  hyperValues[14] = 4;
  const hyperExplanation = explainCandidates(hyperValues, hyperRules, 30);
  assert.ok(
    hyperExplanation.eliminated.find((item) => item.digit === 4).reasons
      .some((reason) => reason.type === 'window' && reason.cell === 'R2C6'),
  );

  for (const generated of [thermo, hyper]) {
    const url = buildShareUrl(generated, 'https://example.com/sudoku/');
    const parsed = parseShareUrl(url);
    assert.equal(parsed.error, undefined);
    assert.equal(parsed.game.rules.variant, generated.rules.variant);
    assert.deepEqual(parsed.game.puzzle, generated.puzzle);
    assert.equal(parsed.game.rules.metaConstraints.length, generated.rules.metaConstraints.length);
  }
});

test('无需试探生成：补齐必要已知数后才允许纯逻辑完成', () => {
  const generated = generatePuzzleWithRequirements({
    rules: {},
    difficulty: 'hard',
    noGuess: true,
  });
  assert.equal(generated.noGuess, true);
  assert.equal(isLogicOnlyPuzzle(generated.puzzle, generated.rules), true);
  assert.ok(generated.clues >= generated.targetClues);
  assert.equal(Game.countSolutions(generated.puzzle, generated.rules, 2), 1);

  const thermo = generatePuzzleWithRequirements({
    rules: { variant: 'thermo' },
    difficulty: 'medium',
    noGuess: true,
  });
  assert.equal(isLogicOnlyPuzzle(thermo.puzzle, thermo.rules), true);
  assert.ok(thermo.clues >= thermo.targetClues);
});

test('微信小程序 Worker 入口与消息协议', async () => {
  let handler = null;
  const messages = [];
  globalThis.worker = {
    onMessage(callback) {
      handler = callback;
    },
    postMessage(message) {
      messages.push(message);
    },
  };
  try {
    await import('../../src/workers/generate-worker-mp.js');
    assert.equal(typeof handler, 'function');
    handler({ id: 'mp-1', request: { rules: {}, difficulty: 'easy' } });
    assert.equal(messages.length, 1);
    assert.equal(messages[0].id, 'mp-1');
    assert.equal(messages[0].result.puzzle.length, 81);
    assert.equal(messages[0].result.unique, true);

    handler({ id: 'mp-2', request: { rules: { variant: 'not-a-variant' }, difficulty: 'easy' } });
    assert.equal(messages.length, 2);
    assert.equal(messages[1].id, 'mp-2');
    assert.ok(messages[1].error);
  } finally {
    delete globalThis.worker;
  }
});

test('分享卡与 PDF 页面：题面、二维码和答案页', () => {
  const generated = Game.generatePuzzle({ rules: {}, difficulty: 'easy' });
  const url = buildShareUrl({ ...generated, difficulty: 'easy' }, 'https://example.com/sudoku/');
  const qr = buildQrDataUrl(url);
  assert.match(qr, /^data:image\/gif;base64,/);
  const card = buildShareCardSvg({ ...generated, difficulty: 'easy' }, url);
  assert.match(card, /^<svg /);
  assert.ok(card.includes('数独工坊'));
  assert.ok(card.includes('标准数独'));
  assert.ok(card.includes('扫码打开同一道题'));
  assert.equal(card.includes('答案不会出现在图片中'), true);

  const pages = buildWorksheetSvgPages([generated], true);
  assert.equal(pages.length, 2);
  assert.ok(pages[0].includes('数独工坊'));
  assert.ok(pages[0].includes('标准数独'));
  assert.ok(pages[1].includes('答案'));
  assert.equal(pages[0].startsWith('<svg '), true);
  assert.equal(buildWorksheetSvgPages([generated], false).length, 1);
});
