import * as Game from './game-api.js';

const CELL_COUNT = 81;

function isArrayOfLength(value, length) {
  return Array.isArray(value) && value.length === length;
}

function isIntegerArray(value, length, min, max) {
  return isArrayOfLength(value, length)
    && value.every((item) => Number.isInteger(item) && item >= min && item <= max);
}

export function validateSavedGame(data, options) {
  const opts = options || {};
  if (!data || typeof data !== 'object') return false;
  if (!isIntegerArray(data.puzzle, CELL_COUNT, 0, 9)) return false;
  if (!isIntegerArray(data.solution, CELL_COUNT, 1, 9)) return false;
  if (!isIntegerArray(data.values, CELL_COUNT, 0, 9)) return false;
  if (data.notes !== undefined && !isIntegerArray(data.notes, CELL_COUNT, 0, 511)) return false;
  let rules;
  try {
    rules = Game.normalizeRules(data.rules || {});
  } catch (error) {
    return false;
  }
  if (!Game.isRuleCombinationValid(rules)) return false;
  if (data.difficulty !== 'custom' && !Game.DIFFICULTIES[data.difficulty]) return false;
  if (!Game.isSolved(data.solution, rules)) return false;
  for (let index = 0; index < CELL_COUNT; index += 1) {
    const clue = data.puzzle[index];
    if (clue !== 0 && clue !== data.solution[index]) return false;
    if (clue !== 0 && data.values[index] !== clue) return false;
  }
  if (!opts.skipUniqueness && Game.countSolutions(data.puzzle, rules, 2) !== 1) return false;
  return true;
}

export function createGameSavePayload(state) {
  return {
    version: 1,
    puzzle: state.puzzle.slice(),
    solution: state.solution.slice(),
    rules: Game.normalizeRules(state.rules),
    dailyDate: state.dailyDate || null,
    libraryId: state.libraryId || null,
    difficulty: state.difficulty,
    clues: state.clues,
    targetClues: state.targetClues,
    customClues: Boolean(state.customClues),
    noGuess: Boolean(state.noGuess),
    values: state.values.slice(),
    notes: state.notes.slice(),
    hints: state.hints,
    mistakes: state.mistakes,
    elapsed: Math.round(state.elapsed * 1000) / 1000,
    paused: state.paused,
    revealed: state.revealed,
    solved: state.solved,
    logicRating: state.logicRating,
  };
}
