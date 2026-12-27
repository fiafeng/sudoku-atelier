import * as Game from './game-api.js';

const CELL_COUNT = 81;
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

const WINDOWS = Object.freeze([
  Object.freeze({ row: 1, col: 1 }),
  Object.freeze({ row: 1, col: 5 }),
  Object.freeze({ row: 5, col: 1 }),
  Object.freeze({ row: 5, col: 5 }),
]);

const KNIGHT_STEPS = Object.freeze([
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
]);

const REASON_ORDER = Object.freeze([
  'row', 'col', 'box', 'window', 'region', 'diagonal',
  'antiKnight', 'antiKing', 'nonConsecutive', 'consecutive', 'variant', 'other',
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
  variant: '专项约束',
  other: '其他约束',
});

const VARIANT_FORMULAS = Object.freeze({
  windoku: '标准宫 + 四个额外窗口 = 1–9',
  jigsaw: '行 / 列 / 锯齿区域 = 1–9',
  consecutive: '白点相邻格 = 相差 1',
  killer: '虚线笼 = 和值，且笼内不重复',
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
  list.push({
    type,
    label: REASON_LABELS[type] || REASON_LABELS.other,
    cellIndex: blockerIndex,
    cell: Game.cellName(blockerIndex),
    value: blockerValue,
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
  if (rules.variant === 'windoku') {
    const row = rowOf(index);
    const col = colOf(index);
    const result = [];
    for (const window of WINDOWS) {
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
    if (normalized.variant === 'windoku') {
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
