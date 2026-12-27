import * as Game from './game-api.js';

export function isLogicOnlyPuzzle(puzzle, rules) {
  try {
    const result = Game.buildWalkthrough(puzzle, rules, {
      maxLevel: 3,
      allowTrials: false,
      branchProofs: false,
    });
    return Boolean(result && result.solved);
  } catch (error) {
    return false;
  }
}

function addClues(puzzle, solution, indices, count) {
  const next = puzzle.slice();
  for (let index = 0; index < count; index += 1) {
    const cell = indices[index];
    next[cell] = solution[cell];
  }
  return next;
}

/**
 * 无猜测模式：先正常生成，再按需从唯一解补入已知数，
 * 直到逐步推理不需要反证试探即可完成。补入的已知数会被计入实际线索数。
 */
export function generatePuzzleWithRequirements(request) {
  const options = request || {};
  const generated = Game.generatePuzzle(options);
  if (!options.noGuess) return generated;

  if (isLogicOnlyPuzzle(generated.puzzle, generated.rules)) {
    return { ...generated, noGuess: true };
  }

  const empties = [];
  for (let index = 0; index < generated.puzzle.length; index += 1) {
    if (generated.puzzle[index] === 0) empties.push(index);
  }
  for (let index = empties.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [empties[index], empties[swap]] = [empties[swap], empties[index]];
  }

  let low = 1;
  let high = empties.length;
  let best = empties.length;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidate = addClues(generated.puzzle, generated.solution, empties, mid);
    if (isLogicOnlyPuzzle(candidate, generated.rules)) {
      best = mid;
      high = mid - 1;
    } else {
      low = mid + 1;
    }
  }

  const puzzle = addClues(generated.puzzle, generated.solution, empties, best);
  return {
    ...generated,
    puzzle,
    clues: generated.clues + best,
    noGuess: true,
  };
}
