import VE from './vendor-sudoku-engine.js';
import VL from './sudoku-variant-logic.js';

const VARIANT_DEFINITIONS = Object.freeze({
  thermo: Object.freeze({
    key: 'thermo',
    label: '温度计数独',
    shortLabel: 'Thermo',
    description: '温度计上的数字从圆头到末端严格递增。',
    engineVariant: 'thermo',
    hasMeta: true,
  }),
  hyper: Object.freeze({
    key: 'hyper',
    label: '超数独',
    shortLabel: 'Hyper',
    description: '在标准宫之外，四个交叠的 3×3 窗口内的数字也不能重复。',
    engineVariant: 'hyper',
    hasMeta: false,
  }),
});

const VARIANT_KEYS = Object.freeze(Object.keys(VARIANT_DEFINITIONS));

const VARIANT_TARGET_CLUES = Object.freeze({
  thermo: Object.freeze({ beginner: 30, easy: 26, medium: 22, hard: 20, expert: 18, extreme: 18 }),
  hyper: Object.freeze({ beginner: 30, easy: 26, medium: 22, hard: 20, expert: 18, extreme: 16 }),
});

function getVariantDefinition(variant) {
  return VARIANT_DEFINITIONS[variant] || null;
}

function isExtraVariant(variant) {
  return Object.prototype.hasOwnProperty.call(VARIANT_DEFINITIONS, String(variant || ''));
}

function targetCluesFor(variant, difficulty) {
  const table = VARIANT_TARGET_CLUES[variant];
  if (!table) return null;
  return Number.isInteger(table[difficulty]) ? table[difficulty] : null;
}

function normalizeMetaConstraints(variant, meta) {
  if (!Array.isArray(meta)) return [];
  if (variant === 'thermo') {
    return meta
      .filter((constraint) => constraint && constraint.kind === 'thermometer' && Array.isArray(constraint.cells))
      .map((constraint, index) => ({
        id: String(constraint.id || `thermo-${index}`),
        kind: 'thermometer',
        cells: constraint.cells.map((cell) => ({ row: Number(cell.row), column: Number(cell.column) })),
      }))
      .filter((constraint) => constraint.cells.length >= 2);
  }
  return [];
}

function engineForRules(rules) {
  const definition = getVariantDefinition(rules && rules.variant);
  if (!definition) throw new Error('未知的专项玩法。');
  const engine = VE.createEngine({ variant: definition.engineVariant });
  if (!definition.hasMeta) return engine;
  return engine.withMeta(normalizeMetaConstraints(definition.key, rules.metaConstraints));
}

function toBoard(values) {
  const board = [];
  for (let row = 0; row < 9; row += 1) {
    const current = [];
    for (let col = 0; col < 9; col += 1) {
      current.push(values[row * 9 + col] || null);
    }
    board.push(current);
  }
  return board;
}

function fromBoard(board) {
  const values = new Array(81).fill(0);
  for (let row = 0; row < 9; row += 1) {
    for (let col = 0; col < 9; col += 1) {
      values[row * 9 + col] = board[row][col] || 0;
    }
  }
  return values;
}

function isBoardComplete(board) {
  return board.every((row) => row.every((value) => value !== null && value !== undefined));
}

function isSolved(values, rules) {
  try {
    const engine = engineForRules(rules);
    const board = toBoard(values);
    return isBoardComplete(board) && engine.validateBoard(board);
  } catch (error) {
    return false;
  }
}

function countSolutions(puzzle, rules, limit) {
  try {
    const engine = engineForRules(rules);
    return engine.countSolutions(toBoard(puzzle), Number.isInteger(limit) ? limit : 2);
  } catch (error) {
    return 0;
  }
}

function solve(puzzle, rules) {
  try {
    const engine = engineForRules(rules);
    const result = engine.solve(toBoard(puzzle));
    return result && result.solved ? fromBoard(result.board) : null;
  } catch (error) {
    return null;
  }
}

function getAllCandidates(values, rules) {
  try {
    const engine = engineForRules(rules);
    const board = toBoard(values);
    if (!engine.validateBoard(board)) return null;
    const masks = new Uint16Array(81);
    for (let index = 0; index < 81; index += 1) {
      const row = Math.floor(index / 9);
      const col = index % 9;
      if (board[row][col] !== null) continue;
      const digits = engine.getCandidates(board, row, col);
      let mask = 0;
      for (const digit of digits) mask |= 1 << (digit - 1);
      masks[index] = mask;
    }
    return masks;
  } catch (error) {
    return null;
  }
}

function getRulePeers(index, rules) {
  if (!Number.isInteger(index) || index < 0 || index >= 81) return [];
  try {
    const engine = engineForRules(rules);
    const peers = new Set();
    const houses = engine.variant.houses;
    for (const houseIndex of houses.cellHouses[index]) {
      for (const cellIndex of houses.houses[houseIndex].cells) {
        if (cellIndex !== index) peers.add(cellIndex);
      }
    }
    if (rules && rules.variant === 'thermo') {
      for (const constraint of normalizeMetaConstraints('thermo', rules.metaConstraints)) {
        const cells = constraint.cells.map((cell) => cell.row * 9 + cell.column);
        if (cells.includes(index)) {
          for (const cell of cells) if (cell !== index) peers.add(cell);
        }
      }
    }
    return Array.from(peers).sort((a, b) => a - b);
  } catch (error) {
    return [];
  }
}

function getConflictCells(values, rules) {
  const conflicts = new Set();
  try {
    const engine = engineForRules(rules);
    const board = toBoard(values);
    for (const house of engine.variant.houses.houses) {
      const seen = new Map();
      for (const cell of house.cells) {
        const row = Math.floor(cell / 9);
        const col = cell % 9;
        const value = board[row][col];
        if (value === null) continue;
        if (seen.has(value)) {
          conflicts.add(seen.get(value));
          conflicts.add(cell);
        } else {
          seen.set(value, cell);
        }
      }
    }
    if (rules && rules.variant === 'thermo') {
      for (const constraint of normalizeMetaConstraints('thermo', rules.metaConstraints)) {
        let previous = null;
        for (const cell of constraint.cells) {
          const value = board[cell.row][cell.column];
          if (value === null) continue;
          const current = cell.row * 9 + cell.column;
          if (previous && value <= previous.value) {
            conflicts.add(previous.index);
            conflicts.add(current);
          }
          previous = { index: current, value };
        }
      }
    }
  } catch (error) {
    return new Set();
  }
  return conflicts;
}

function pruneNotes(notes, values, rules) {
  const masks = getAllCandidates(values, rules);
  if (!masks) return false;
  let changed = false;
  for (let index = 0; index < 81; index += 1) {
    if (values[index] !== 0) continue;
    const next = notes[index] & masks[index];
    if (next !== notes[index]) {
      notes[index] = next;
      changed = true;
    }
  }
  return changed;
}

function findHint(values, puzzle, solution, rules) {
  try {
    const engine = engineForRules(rules);
    const result = engine.revealNext(toBoard(values), toBoard(solution), toBoard(puzzle));
    if (!result) return null;
    return { index: result.row * 9 + result.column, digit: result.value };
  } catch (error) {
    return null;
  }
}

function isSolvableBySinglesWithEngine(engine, puzzleBoard) {
  const board = puzzleBoard.map((row) => row.slice());
  for (let guard = 0; guard < 200; guard += 1) {
    let placement = null;

    scan: for (let row = 0; row < 9; row += 1) {
      for (let col = 0; col < 9; col += 1) {
        if (board[row][col] !== null) continue;
        const candidates = engine.getCandidates(board, row, col);
        if (candidates.length === 0) return false;
        if (candidates.length === 1) {
          placement = { row, col, digit: candidates[0] };
          break scan;
        }
      }
    }

    if (!placement) {
      hidden: for (const house of engine.variant.houses.houses) {
        const present = new Set();
        for (const cell of house.cells) {
          const value = board[Math.floor(cell / 9)][cell % 9];
          if (value !== null) present.add(value);
        }
        for (let digit = 1; digit <= 9; digit += 1) {
          if (present.has(digit)) continue;
          let spot = null;
          let count = 0;
          for (const cell of house.cells) {
            const row = Math.floor(cell / 9);
            const col = cell % 9;
            if (board[row][col] !== null) continue;
            if (engine.getCandidates(board, row, col).includes(digit)) {
              spot = { row, col, digit };
              count += 1;
              if (count > 1) break;
            }
          }
          if (count === 1) {
            placement = spot;
            break hidden;
          }
        }
      }
    }

    if (!placement) break;
    board[placement.row][placement.col] = placement.digit;
  }
  return isBoardComplete(board);
}

function isSolvableBySingles(puzzle, rules) {
  try {
    const engine = engineForRules(rules);
    return isSolvableBySinglesWithEngine(engine, toBoard(puzzle));
  } catch (error) {
    return false;
  }
}

function variantHouseLabel(house, variant) {
  if (house.kind === 'row') return `第 ${Number(String(house.id).split('-').pop()) + 1} 行`;
  if (house.kind === 'column') return `第 ${Number(String(house.id).split('-').pop()) + 1} 列`;
  if (house.kind === 'region') return `第 ${Number(String(house.id).split('-').pop()) + 1} 宫`;
  if (house.kind === 'hyper') {
    const labels = {
      'hyper-top': '上方额外窗口',
      'hyper-left': '左侧额外窗口',
      'hyper-right': '右侧额外窗口',
      'hyper-bottom': '下方额外窗口',
    };
    return labels[house.id] || '额外窗口';
  }
  return house.id;
}

function createLogicSolver(rules) {
  const definition = getVariantDefinition(rules && rules.variant);
  if (!definition) return null;
  const engine = engineForRules(rules);
  return VL.createSolver(engine, {
    variant: definition.key,
    metaConstraints: normalizeMetaConstraints(definition.key, rules.metaConstraints),
    houseLabel: (house) => variantHouseLabel(house, definition.key),
  });
}

function emptyLogicResult(contradiction) {
  return {
    solved: false,
    contradiction: Boolean(contradiction),
    steps: [],
    board: null,
    maxLevelUsed: 0,
    trialCount: 0,
  };
}

function buildWalkthrough(puzzle, rules, options) {
  const definition = getVariantDefinition(rules && rules.variant);
  if (!definition) return emptyLogicResult(false);
  let solver;
  try {
    solver = createLogicSolver(rules);
  } catch (error) {
    return emptyLogicResult(true);
  }
  return solver.buildWalkthrough(puzzle, options);
}

function solveLogically(puzzle, rules, options) {
  const definition = getVariantDefinition(rules && rules.variant);
  if (!definition) return emptyLogicResult(false);
  let solver;
  try {
    solver = createLogicSolver(rules);
  } catch (error) {
    return emptyLogicResult(true);
  }
  return solver.solveLogically(puzzle, options);
}

function findNextLogicStep(puzzle, rules, options) {
  const definition = getVariantDefinition(rules && rules.variant);
  if (!definition) {
    return { contradiction: true, solved: false, step: null, message: '未知的专项玩法。' };
  }
  let solver;
  try {
    solver = createLogicSolver(rules);
  } catch (error) {
    return { contradiction: true, solved: false, step: null, message: '当前盘面无法按专项玩法规则解析。' };
  }
  return solver.findNextLogicStep(puzzle, options);
}

function rateLogic(puzzle, rules) {
  const definition = getVariantDefinition(rules && rules.variant);
  if (!definition) return 4;
  let solver;
  try {
    solver = createLogicSolver(rules);
  } catch (error) {
    return 4;
  }
  return solver.rateLogic(puzzle);
}

function buildAttempt(variant) {
  if (variant === 'hyper') {
    const engine = VE.createEngine({ variant: 'hyper' });
    return { engine, solution: engine.generateSolvedBoard(), meta: [] };
  }
  if (variant === 'thermo') {
    const baseEngine = VE.createEngine({ variant: 'thermo' });
    const base = baseEngine.generatePuzzle('hard');
    if (!base) return null;
    const meta = normalizeMetaConstraints('thermo', base.metaConstraints);
    const engine = VE.createEngine({ variant: 'thermo' }).withMeta(meta);
    return { engine, solution: base.solution, meta };
  }
  return null;
}

function generatePuzzle(options) {
  const opts = options || {};
  const variant = opts.variant;
  if (!isExtraVariant(variant)) return null;
  const targetClues = Number.isInteger(opts.targetClues) ? opts.targetClues : 26;
  const maxAttempts = Number.isInteger(opts.maxAttempts) && opts.maxAttempts > 0 ? opts.maxAttempts : 250;
  const requireAdvancedLogic = Boolean(opts.requireAdvancedLogic);

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let state;
    try {
      state = buildAttempt(variant);
    } catch (error) {
      state = null;
    }
    if (!state) continue;

    let puzzle;
    try {
      puzzle = state.engine.removeCells(state.solution, targetClues, 200);
    } catch (error) {
      puzzle = null;
    }
    if (!puzzle) continue;
    if (state.engine.countClues(puzzle) !== targetClues) continue;
    if (!state.engine.hasUniqueSolution(puzzle)) continue;
    if (requireAdvancedLogic && isSolvableBySinglesWithEngine(state.engine, puzzle)) continue;

    return {
      variant,
      puzzle: fromBoard(puzzle),
      solution: fromBoard(state.solution),
      metaConstraints: state.meta,
      clues: targetClues,
      targetClues,
      attempts: attempt,
      unique: true,
    };
  }
  return null;
}

export default Object.freeze({
  VARIANT_DEFINITIONS,
  VARIANT_KEYS,
  VARIANT_TARGET_CLUES,
  getVariantDefinition,
  isExtraVariant,
  targetCluesFor,
  normalizeMetaConstraints,
  engineForRules,
  toBoard,
  fromBoard,
  isSolved,
  countSolutions,
  solve,
  getAllCandidates,
  getRulePeers,
  getConflictCells,
  pruneNotes,
  findHint,
  buildWalkthrough,
  solveLogically,
  findNextLogicStep,
  rateLogic,
  isSolvableBySingles,
  generatePuzzle,
});
