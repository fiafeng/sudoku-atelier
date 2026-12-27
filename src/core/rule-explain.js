import * as Game from './game-api.js';

const CELL_COUNT = 81;
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const WINDOWS = Object.freeze([
  Object.freeze({ row: 1, col: 1 }),
  Object.freeze({ row: 1, col: 5 }),
  Object.freeze({ row: 5, col: 1 }),
  Object.freeze({ row: 5, col: 5 }),
]);

const HYPER_WINDOWS = Object.freeze([
  Object.freeze({ row: 1, col: 3 }),
  Object.freeze({ row: 3, col: 1 }),
  Object.freeze({ row: 3, col: 5 }),
  Object.freeze({ row: 5, col: 3 }),
]);

const KNIGHT_STEPS = Object.freeze([
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
]);

const REASON_ORDER = Object.freeze([
  'row', 'col', 'box', 'window', 'region', 'diagonal',
  'antiKnight', 'antiKing', 'nonConsecutive', 'consecutive', 'thermo', 'killer',
  'variant', 'other',
]);

const REASON_LABELS = Object.freeze({
  row: '同行',
  col: '同列',
  box: '同宫',
  window: '窗口',
  region: '锯齿区域',
  diagonal: '对角线',
  antiKnight: '马步',
  antiKing: '国王',
  nonConsecutive: '不连续',
  consecutive: '连续白点',
  thermo: '温度计',
  killer: '杀手笼',
  variant: '专项约束',
  other: '其他约束',
});

const VARIANT_FORMULAS = Object.freeze({
  windoku: '标准宫 + 四个额外窗口 = 1–9',
  jigsaw: '行 / 列 / 锯齿区域 = 1–9',
  consecutive: '白点相邻格 = 相差 1',
  killer: '虚线笼 = 和值，且笼内不重复',
  thermo: '温度计路径从圆头到末端严格递增',
  hyper: '标准宫 + 四个交叠窗口 = 1–9',
});

function rowOf(index) {
  return Math.floor(index / 9);
}

function colOf(index) {
  return index % 9;
}

function rowColValid(row, col) {
  return row >= 0 && row < 9 && col >= 0 && col < 9;
}

function cellIndex(row, col) {
  return row * 9 + col;
}

function addReason(reasonsByDigit, digit, type, blockerIndex, blockerValue) {
  if (digit < 1 || digit > 9) return;
  const list = reasonsByDigit[digit] || (reasonsByDigit[digit] = []);
  if (list.some((item) => item.type === type && item.cellIndex === blockerIndex)) return;
  const label = REASON_LABELS[type] || REASON_LABELS.other;
  const cell = Game.cellName(blockerIndex);
  list.push({
    type,
    label,
    cellIndex: blockerIndex,
    cell,
    value: blockerValue,
    text: `${label} ${cell}=${blockerValue}`,
  });
}

function addCustomReason(reasonsByDigit, digit, type, text, ref) {
  if (digit < 1 || digit > 9) return;
  const list = reasonsByDigit[digit] || (reasonsByDigit[digit] = []);
  if (list.some((item) => item.type === type && item.ref === ref)) return;
  list.push({
    type,
    label: REASON_LABELS[type] || REASON_LABELS.other,
    cellIndex: -1,
    cell: '',
    value: null,
    ref,
    text,
  });
}

function addSameValue(reasonsByDigit, values, cells, type) {
  for (const peer of cells) {
    const value = values[peer];
    if (value) addReason(reasonsByDigit, value, type, peer, value);
  }
}

function rowPeers(index) {
  const row = rowOf(index);
  const result = [];
  for (let col = 0; col < 9; col += 1) {
    const peer = cellIndex(row, col);
    if (peer !== index) result.push(peer);
  }
  return result;
}

function colPeers(index) {
  const col = colOf(index);
  const result = [];
  for (let row = 0; row < 9; row += 1) {
    const peer = cellIndex(row, col);
    if (peer !== index) result.push(peer);
  }
  return result;
}

function boxPeers(index) {
  const row = rowOf(index);
  const col = colOf(index);
  const top = Math.floor(row / 3) * 3;
  const left = Math.floor(col / 3) * 3;
  const result = [];
  for (let r = top; r < top + 3; r += 1) {
    for (let c = left; c < left + 3; c += 1) {
      const peer = cellIndex(r, c);
      if (peer !== index) result.push(peer);
    }
  }
  return result;
}

function regionPeers(index, rules) {
  if (!rules.variant) return null;
  if (rules.variant === 'jigsaw') {
    const map = Game.JIGSAW_REGION_MAP;
    const region = map[rowOf(index)] && map[rowOf(index)][colOf(index)];
    if (region === undefined) return [];
    const result = [];
    for (let i = 0; i < CELL_COUNT; i += 1) {
      if (i !== index && map[rowOf(i)][colOf(i)] === region) result.push(i);
    }
    return result;
  }
  if (rules.variant === 'windoku' || rules.variant === 'hyper') {
    const row = rowOf(index);
    const col = colOf(index);
    const result = [];
    const windows = rules.variant === 'hyper' ? HYPER_WINDOWS : WINDOWS;
    for (const window of windows) {
      if (row >= window.row && row < window.row + 3 && col >= window.col && col < window.col + 3) {
        for (let r = window.row; r < window.row + 3; r += 1) {
          for (let c = window.col; c < window.col + 3; c += 1) {
            const peer = cellIndex(r, c);
            if (peer !== index) result.push(peer);
          }
        }
      }
    }
    return result;
  }
  return [];
}

function diagonalPeers(index) {
  const row = rowOf(index);
  const col = colOf(index);
  const cells = new Set();
  if (row === col) {
    for (let i = 0; i < 9; i += 1) cells.add(cellIndex(i, i));
  }
  if (row + col === 8) {
    for (let i = 0; i < 9; i += 1) cells.add(cellIndex(i, 8 - i));
  }
  cells.delete(index);
  return Array.from(cells);
}

function offsetPeers(index, steps) {
  const row = rowOf(index);
  const col = colOf(index);
  const result = [];
  for (const [dr, dc] of steps) {
    const r = row + dr;
    const c = col + dc;
    if (rowColValid(r, c)) result.push(cellIndex(r, c));
  }
  return result;
}

function orthoPeers(index) {
  return offsetPeers(index, [[-1, 0], [1, 0], [0, -1], [0, 1]]);
}

function kingDiagonalPeers(index) {
  return offsetPeers(index, [[-1, -1], [-1, 1], [1, -1], [1, 1]]);
}

function cellMask(masks, index) {
  return Number.isInteger(masks[index]) ? masks[index] : 0;
}

function bitCount(mask) {
  let count = 0;
  let value = mask & 0x1ff;
  while (value) {
    count += value & 1;
    value >>= 1;
  }
  return count;
}

function cageCanMakeSum(cellMasks, target, usedMask, unique) {
  if (target < cellMasks.length || target > cellMasks.length * 9) return false;
  const masks = cellMasks.map((mask) => (unique ? mask & ~usedMask : mask));
  if (masks.some((mask) => mask === 0)) return false;
  masks.sort((a, b) => bitCount(a) - bitCount(b));
  const search = (index, remaining, used) => {
    if (index === masks.length) return remaining === 0;
    const left = masks.length - index;
    if (remaining < left || remaining > left * 9) return false;
    const mask = masks[index];
    for (let digit = 1; digit <= 9; digit += 1) {
      const bit = 1 << (digit - 1);
      if (!(mask & bit)) continue;
      const nextUsed = used | bit;
      if (search(index + 1, remaining - digit, nextUsed)) return true;
    }
    return false;
  };
  return search(0, target, usedMask);
}

function addThermoReasons(reasonsByDigit, values, normalized, index) {
  for (const constraint of normalized.metaConstraints || []) {
    if (!constraint || constraint.kind !== 'thermometer' || !Array.isArray(constraint.cells)) continue;
    const cells = constraint.cells.map((cell) => cellIndex(Number(cell.row), Number(cell.column)));
    const position = cells.indexOf(index);
    if (position < 0) continue;
    const id = String(constraint.id || `thermo-${position}`);
    const min = position + 1;
    const max = 9 - (cells.length - 1 - position);
    for (let digit = 1; digit < min; digit += 1) {
      addCustomReason(reasonsByDigit, digit, 'thermo', `温度计路径长度只允许 ${min}–${max}`, `thermo-length:${id}`);
    }
    for (let digit = max + 1; digit <= 9; digit += 1) {
      addCustomReason(reasonsByDigit, digit, 'thermo', `温度计路径长度只允许 ${min}–${max}`, `thermo-length:${id}`);
    }
    for (let cellPosition = 0; cellPosition < cells.length; cellPosition += 1) {
      if (cellPosition === position) continue;
      const blocker = cells[cellPosition];
      const value = values[blocker];
      if (!value) continue;
      if (cellPosition < position) {
        for (let digit = 1; digit <= value; digit += 1) {
          addReason(reasonsByDigit, digit, 'thermo', blocker, value);
        }
      } else {
        for (let digit = value; digit <= 9; digit += 1) {
          addReason(reasonsByDigit, digit, 'thermo', blocker, value);
        }
      }
    }
  }
}

function addKillerReasons(reasonsByDigit, values, masks, normalized, index) {
  for (const constraint of normalized.metaConstraints || []) {
    if (!constraint || constraint.kind !== 'cage-sum' || !Array.isArray(constraint.cells)) continue;
    const cageCells = constraint.cells.map((cell) => cellIndex(Number(cell.row), Number(cell.column)));
    if (!cageCells.includes(index)) continue;
    const sum = Number(constraint.sum);
    if (!Number.isFinite(sum)) continue;
    const unique = constraint.uniqueDigits !== false;
    let fixedSum = 0;
    let usedMask = 0;
    let fixedDuplicate = false;
    const emptyPeers = [];
    for (const cell of cageCells) {
      if (cell === index) continue;
      const value = Number(values[cell]) || 0;
      if (value) {
        const bit = 1 << (value - 1);
        if (unique && (usedMask & bit)) fixedDuplicate = true;
        usedMask |= bit;
        fixedSum += value;
      } else {
        emptyPeers.push(cell);
      }
    }
    const ref = String(constraint.id || `cage-${cageCells[0]}`) || `cage-${cageCells.join('-')}`;
    for (const digit of DIGITS) {
      const bit = 1 << (digit - 1);
      let feasible = !fixedDuplicate && !(unique && (usedMask & bit));
      if (feasible) {
        const remainingMasks = emptyPeers.map((cell) => cellMask(masks, cell));
        feasible = cageCanMakeSum(
          remainingMasks,
          sum - fixedSum - digit,
          unique ? usedMask | bit : usedMask,
          unique,
        );
      }
      if (!feasible) {
        addCustomReason(
          reasonsByDigit,
          digit,
          'killer',
          `和 ${sum} 的笼内无法完成`,
          `cage:${ref}`,
        );
      }
    }
  }
}

function sortReasons(list) {
  return list.sort((a, b) => {
    const order = REASON_ORDER.indexOf(a.type) - REASON_ORDER.indexOf(b.type);
    return order || a.cellIndex - b.cellIndex;
  });
}

/**
 * 解释当前选中格的候选数来源。
 * 基础数独和可叠加规则（对角线/马步/国王/不连续）会完整展开；
 * 专项变体还会利用其直接同数/白点约束，但笼和等由求解器传播的
 * 高阶删选会以“专项约束”兜底，不会伪装成完整的逻辑证明。
 */
export function explainCandidates(values, rules, index) {
  if (!Array.isArray(values) || values.length !== CELL_COUNT) return null;
  if (!Number.isInteger(index) || index < 0 || index >= CELL_COUNT) return null;
  const currentValue = Number(values[index]) || 0;
  if (currentValue) {
    return {
      index,
      cell: Game.cellName(index),
      filled: currentValue,
      candidates: [],
      eliminated: [],
      complete: true,
      unavailable: false,
    };
  }
  let normalized;
  try {
    normalized = Game.normalizeRules(rules || {});
  } catch (error) {
    return null;
  }
  let masks;
  try {
    masks = Game.getCandidates(values, normalized);
  } catch (error) {
    return null;
  }
  if (!masks || typeof masks.length !== 'number') {
    return {
      index,
      cell: Game.cellName(index),
      filled: currentValue,
      candidates: [],
      eliminated: [],
      complete: false,
      unavailable: true,
    };
  }
  const mask = cellMask(masks, index);
  const isVariant = Boolean(normalized.variant);
  const reasonsByDigit = {};
  let complete = true;

  if (!currentValue) {
    addSameValue(reasonsByDigit, values, rowPeers(index), 'row');
    addSameValue(reasonsByDigit, values, colPeers(index), 'col');
    if (normalized.variant !== 'jigsaw') {
      addSameValue(reasonsByDigit, values, boxPeers(index), 'box');
    }
    if (normalized.variant === 'windoku' || normalized.variant === 'hyper') {
      addSameValue(reasonsByDigit, values, regionPeers(index, normalized), 'window');
    } else if (normalized.variant === 'jigsaw') {
      addSameValue(reasonsByDigit, values, regionPeers(index, normalized), 'region');
    }

    if (normalized.diagonal) {
      addSameValue(reasonsByDigit, values, diagonalPeers(index), 'diagonal');
    }
    if (normalized.antiKnight) {
      addSameValue(reasonsByDigit, values, offsetPeers(index, KNIGHT_STEPS), 'antiKnight');
    }
    if (normalized.antiKing) {
      addSameValue(reasonsByDigit, values, kingDiagonalPeers(index), 'antiKing');
    }
    if (normalized.nonConsecutive) {
      for (const peer of orthoPeers(index)) {
        const value = values[peer];
        if (!value) continue;
        addReason(reasonsByDigit, value - 1, 'nonConsecutive', peer, value);
        addReason(reasonsByDigit, value + 1, 'nonConsecutive', peer, value);
      }
    }
    if (normalized.variant === 'consecutive') {
      for (const constraint of normalized.metaConstraints || []) {
        if (!constraint || constraint.kind !== 'kropki') continue;
        const a = cellIndex(constraint.a.row, constraint.a.column);
        const b = cellIndex(constraint.b.row, constraint.b.column);
        if (a !== index && b !== index) continue;
        const other = a === index ? b : a;
        const otherValue = values[other];
        if (!otherValue) continue;
        for (const digit of DIGITS) {
          if (Math.abs(digit - otherValue) !== 1) {
            addReason(reasonsByDigit, digit, 'consecutive', other, otherValue);
          }
        }
      }
    }
    if (normalized.variant === 'thermo') {
      addThermoReasons(reasonsByDigit, values, normalized, index);
    }
    if (normalized.variant === 'killer') {
      addKillerReasons(reasonsByDigit, values, masks, normalized, index);
    }
  }

  const candidates = [];
  const eliminated = [];
  for (const digit of DIGITS) {
    if (mask & (1 << (digit - 1))) {
      candidates.push(digit);
      continue;
    }
    let reasons = reasonsByDigit[digit] || [];
    if (!currentValue && reasons.length === 0) {
      const label = isVariant ? '专项约束' : '其他约束';
      reasons = [{
        type: isVariant ? 'variant' : 'other',
        label,
        cellIndex: -1,
        cell: '',
        value: null,
        text: label,
      }];
      complete = false;
    }
    eliminated.push({ digit, reasons: sortReasons(reasons.slice()) });
  }

  return {
    index,
    cell: Game.cellName(index),
    filled: currentValue,
    candidates,
    eliminated,
    complete: !isVariant || complete,
    unavailable: false,
  };
}

export function ruleReference(rules) {
  const normalized = Game.normalizeRules(rules || {});
  const base = normalized.variant === 'jigsaw'
    ? {
      key: 'standard',
      label: '基础规则',
      formula: '行 / 列 / 锯齿区域 = 1–9',
      description: '每行、每列、每个锯齿区域内都不能重复。',
    }
    : {
      key: 'standard',
      label: '基础规则',
      formula: '行 / 列 / 宫 = 1–9',
      description: '每行、每列、每个 3×3 宫内都不能重复。',
    };
  const result = [base];
  if (normalized.variant) {
    const definition = Game.VARIANT_DEFINITIONS[normalized.variant];
    if (definition) {
      result.push({
        key: `variant:${normalized.variant}`,
        label: definition.label,
        formula: VARIANT_FORMULAS[normalized.variant] || '',
        description: definition.description,
      });
    }
    return result;
  }
  for (const key of Game.activeRuleKeys(normalized)) {
    const meta = Game.ruleMeta(key);
    if (meta) {
      result.push({
        key,
        label: meta.fullLabel,
        formula: meta.formula,
        description: meta.description,
      });
    }
  }
  return result;
}

export function manualFillEntries(initial, givens) {
  if (!Array.isArray(initial) || !Array.isArray(givens) || initial.length !== CELL_COUNT || givens.length !== CELL_COUNT) {
    return [];
  }
  const entries = [];
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if (initial[index] && !givens[index]) {
      entries.push({ index, value: initial[index] });
    }
  }
  return entries;
}
