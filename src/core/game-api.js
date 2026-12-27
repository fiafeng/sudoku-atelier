import Core from './sudoku-core.js';
import Variants from './sudoku-variants.js';
import Extra from './variant-extra.js';

export const CELL_COUNT = 81;
export const RULE_KEYS = ['diagonal', 'antiKnight', 'antiKing', 'nonConsecutive'];
export const VARIANT_KEYS = Object.freeze([...Variants.VARIANT_KEYS, ...Extra.VARIANT_KEYS]);
export const RULE_DEFINITIONS = Core.RULE_DEFINITIONS;
export const DIFFICULTIES = Core.DIFFICULTIES;
export const LOGIC_LEVEL_LABELS = Core.LOGIC_LEVEL_LABELS;
export const VARIANT_DEFINITIONS = Object.freeze({
  ...Variants.VARIANT_DEFINITIONS,
  ...Extra.VARIANT_DEFINITIONS,
});
export const JIGSAW_REGION_MAP = Variants.JIGSAW_REGION_MAP;

export const LOGIC_SHORT_LABELS = {
  1: '基础',
  2: '进阶',
  3: '高级',
  4: '需要试探',
};

export function normalizeRules(rules) {
  return Core.normalizeRules(rules || {});
}

export function hasVariant(rules) {
  return Boolean(rules && typeof rules.variant === 'string' && rules.variant);
}

export function activeRuleKeys(rules) {
  return hasVariant(rules) ? [] : Core.activeRuleKeys(rules);
}

export function difficultyMeta(key) {
  return Core.difficultyMeta(key) || Core.difficultyMeta('medium');
}

export function ruleMeta(key) {
  return Core.ruleMeta(key);
}

export function canToggleRule(rules, key) {
  if (Extra.isExtraVariant(rules && rules.variant)) return false;
  return Core.canToggleRule(rules, key);
}

export function isRuleCombinationValid(rules) {
  const normalized = Core.normalizeRules(rules || {});
  if (Extra.isExtraVariant(normalized.variant)) {
    return !RULE_KEYS.some((key) => normalized[key]);
  }
  return Core.isRuleCombinationValid(rules);
}

export function targetCluesFor(difficulty, rules) {
  if (Extra.isExtraVariant(rules && rules.variant)) {
    return Extra.targetCluesFor(rules.variant, difficulty);
  }
  if (hasVariant(rules)) {
    const target = Variants.targetCluesFor(rules.variant, difficulty);
    if (Number.isInteger(target)) return target;
  }
  return Core.targetCluesFor(difficulty, rules);
}

export function getModeTitle(rules) {
  if (Extra.isExtraVariant(rules && rules.variant)) {
    const definition = Extra.getVariantDefinition(rules.variant);
    return definition ? definition.label : '专项玩法';
  }
  if (hasVariant(rules)) {
    const definition = Variants.getVariantDefinition(rules.variant);
    return definition ? definition.label : '专项玩法';
  }
  const keys = Core.activeRuleKeys(rules);
  if (keys.length === 0) return '标准数独';
  if (keys.length === 1) return Core.ruleMeta(keys[0]).fullLabel;
  return keys.map((key) => Core.ruleMeta(key).label).join(' · ');
}

/**
 * Generate synchronously so the same API runs in H5, mini-program and App
 * webviews. Callers show a loading state before invoking this function.
 */
export function generatePuzzle(options) {
  const opts = options || {};
  const difficulty = Core.difficultyMeta(opts.difficulty) ? opts.difficulty : 'medium';
  const meta = Core.difficultyMeta(difficulty);
  const rules = normalizeRules(opts.rules || {});
  const customTarget = Number.isInteger(opts.targetClues)
    && opts.targetClues >= 0
    && opts.targetClues <= CELL_COUNT;

  if (Extra.isExtraVariant(rules.variant)) {
    const targetClues = customTarget
      ? opts.targetClues
      : Extra.targetCluesFor(rules.variant, difficulty);
    const generated = Extra.generatePuzzle({
      variant: rules.variant,
      targetClues,
      requireAdvancedLogic: Boolean(meta.requiresAdvancedLogic),
      maxAttempts: 300,
    });
    if (!generated) throw new Error('专项玩法生成失败，请重试。');
    return {
      puzzle: generated.puzzle,
      solution: generated.solution,
      rules: Core.normalizeRules({
        variant: rules.variant,
        metaConstraints: generated.metaConstraints,
      }),
      difficulty,
      clues: generated.clues,
      targetClues,
      unique: true,
      seeded: false,
    };
  }

  if (hasVariant(rules)) {
    const targetClues = customTarget
      ? opts.targetClues
      : Variants.targetCluesFor(rules.variant, difficulty);
    const generated = Variants.generatePuzzle({
      variant: rules.variant,
      targetClues,
      requireAdvancedLogic: Boolean(meta.requiresAdvancedLogic),
      maxAttempts: 300,
    });
    if (!generated) throw new Error('专项玩法生成失败，请重试。');
    return {
      puzzle: generated.puzzle,
      solution: generated.solution,
      rules: Core.normalizeRules({
        variant: rules.variant,
        metaConstraints: generated.metaConstraints,
      }),
      difficulty,
      clues: generated.clues,
      targetClues,
      unique: true,
      seeded: Boolean(generated.seeded),
    };
  }

  const request = {
    rules,
    difficulty,
    maxAttempts: opts.maxAttempts,
  };
  if (customTarget) request.targetClues = opts.targetClues;
  if (Number.isInteger(opts.rngSeed)) request.rng = Core.createRng(opts.rngSeed);
  if (opts.deterministic) request.deterministic = true;
  if (Number.isFinite(opts.timeBudgetMs) && opts.timeBudgetMs > 0) {
    request.timeBudgetMs = opts.timeBudgetMs;
  }
  const generated = Core.generatePuzzle(request);
  if (!generated) throw new Error('标准数独生成失败，请重试。');
  return {
    ...generated,
    rules: normalizeRules(generated.rules || rules),
    difficulty,
    unique: Boolean(generated.unique),
  };
}

export function normalizeMetaConstraints(variant, metaConstraints) {
  if (Extra.isExtraVariant(variant)) {
    return Extra.normalizeMetaConstraints(variant, metaConstraints || []);
  }
  return Variants.normalizeMetaConstraints(variant, metaConstraints || []);
}

export function createRng(seed) {
  return Core.createRng(seed);
}

export function rateLogic(puzzle, rules) {
  try {
    if (Extra.isExtraVariant(rules && rules.variant)) return Extra.rateLogic(puzzle, rules);
    return hasVariant(rules) ? Variants.rateLogic(puzzle, rules) : Core.rateLogic(puzzle, rules);
  } catch (error) {
    return 4;
  }
}

export function getCandidates(values, rules) {
  if (Extra.isExtraVariant(rules && rules.variant)) return Extra.getAllCandidates(values, rules);
  return hasVariant(rules)
    ? Variants.getAllCandidates(values, rules)
    : Core.getAllCandidates(values, rules);
}

export function getConflicts(values, rules) {
  let conflicts;
  if (Extra.isExtraVariant(rules && rules.variant)) {
    conflicts = Extra.getConflictCells(values, rules);
  } else {
    conflicts = hasVariant(rules)
      ? Variants.getConflictCells(values, rules)
      : Core.getConflicts(values, rules);
  }
  return conflicts instanceof Set ? conflicts : new Set(conflicts || []);
}

export function getRulePeers(index, rules) {
  if (Extra.isExtraVariant(rules && rules.variant)) return Extra.getRulePeers(index, rules);
  return hasVariant(rules)
    ? Variants.getRulePeers(index, rules)
    : Core.getRulePeers(index, rules);
}

export function isSolved(values, rules) {
  if (Extra.isExtraVariant(rules && rules.variant)) return Extra.isSolved(values, rules);
  return hasVariant(rules) ? Variants.isSolved(values, rules) : Core.isSolved(values, rules);
}

export function solve(values, rules) {
  if (Extra.isExtraVariant(rules && rules.variant)) return Extra.solve(values, rules);
  return hasVariant(rules) ? Variants.solve(values, rules) : Core.solve(values, rules);
}

export function countSolutions(puzzle, rules, limit = 2) {
  if (Extra.isExtraVariant(rules && rules.variant)) return Extra.countSolutions(puzzle, rules, limit);
  return hasVariant(rules)
    ? Variants.countSolutions(puzzle, rules, limit)
    : Core.countSolutions(puzzle, rules, limit);
}

export function pruneNotes(notes, values, rules, placed) {
  if (Extra.isExtraVariant(rules && rules.variant)) {
    Extra.pruneNotes(notes, values, rules);
    return;
  }
  if (hasVariant(rules)) {
    Variants.pruneNotes(notes, values, rules);
    return;
  }
  for (const item of placed || []) {
    Core.pruneNotes(notes, item.index, item.digit, rules);
  }
}

export function findHintStep(values, rules, options) {
  const opts = options || { maxLevel: 3 };
  if (Extra.isExtraVariant(rules && rules.variant)) {
    return Extra.findNextLogicStep(values, rules, opts);
  }
  return hasVariant(rules)
    ? Variants.findNextLogicStep(values, rules, opts)
    : Core.findNextLogicStep(values, rules, opts);
}

export function findDirectHint(values, puzzle, solution, rules) {
  if (Extra.isExtraVariant(rules && rules.variant)) return Extra.findHint(values, puzzle, solution, rules);
  return hasVariant(rules) ? Variants.findHint(values, puzzle, solution, rules) : null;
}

export function buildWalkthrough(startValues, rules, options) {
  const opts = {
    maxLevel: 3,
    allowTrials: true,
    branchProofs: true,
    ...(options || {}),
  };
  if (Extra.isExtraVariant(rules && rules.variant)) {
    return Extra.buildWalkthrough(startValues, rules, opts);
  }
  return hasVariant(rules)
    ? Variants.buildWalkthrough(startValues, rules, opts)
    : Core.buildWalkthrough(startValues, rules, opts);
}

export function cellName(index) {
  return `R${Math.floor(index / 9) + 1}C${(index % 9) + 1}`;
}

export function variantForRules(rules) {
  return hasVariant(rules) ? rules.variant : '';
}
