import test from 'node:test';
import assert from 'node:assert/strict';

import * as Game from '../../src/core/game-api.js';
import { buildBackupDocument, parseBackupText, summarizeBackup, backupDownloadName } from '../../src/core/backup.js';
import { explainCandidates, manualFillEntries, ruleReference } from '../../src/core/rule-explain.js';
import { createGameSavePayload } from '../../src/core/saved-game.js';
import { dailyConfigForDate, formatTime, createEmptyStats, recordSolveStats } from '../../src/core/stats.js';
import { buildShareUrl, parseShareUrl } from '../../src/core/transfer.js';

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
  assert.match(backupDownloadName(new Date(2026, 0, 2, 3, 4)), /20260102-0304\.json$/);

  assert.match(parseBackupText('{"kind":"puzzle"}').error, /不是/);
  assert.match(parseBackupText('{bad json').error, /无法解析/);
  assert.equal(summarizeBackup({}).hasGame, false);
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
