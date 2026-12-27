import Variants from './sudoku-variants.js';
import Extra from './variant-extra.js';

const pct = (value) => `${(value / 9) * 100}%`;

function verticalLine(x, startRow, length, kind) {
  return {
    kind,
    className: `${kind === 'cage' ? 'is-cage' : 'is-region'} is-vertical`,
    style: {
      left: pct(x),
      top: pct(startRow),
      width: '3rpx',
      height: pct(length),
    },
  };
}

function horizontalLine(y, startColumn, length, kind) {
  return {
    kind,
    className: `${kind === 'cage' ? 'is-cage' : 'is-region'} is-horizontal`,
    style: {
      left: pct(startColumn),
      top: pct(y),
      width: pct(length),
      height: '3rpx',
    },
  };
}

function groupedVerticalLines(different, getKind = () => 'region') {
  const lines = [];
  for (let x = 1; x < 9; x += 1) {
    let start = -1;
    for (let row = 0; row <= 9; row += 1) {
      const isDifferent = row < 9 && different(row, x);
      if (isDifferent && start < 0) start = row;
      if (!isDifferent && start >= 0) {
        lines.push(verticalLine(x, start, row - start, getKind(x, start)));
        start = -1;
      }
    }
  }
  return lines;
}

function groupedHorizontalLines(different, getKind = () => 'region') {
  const lines = [];
  for (let y = 1; y < 9; y += 1) {
    let start = -1;
    for (let col = 0; col <= 9; col += 1) {
      const isDifferent = col < 9 && different(col, y);
      if (isDifferent && start < 0) start = col;
      if (!isDifferent && start >= 0) {
        lines.push(horizontalLine(y, start, col - start, getKind(start, y)));
        start = -1;
      }
    }
  }
  return lines;
}

function buildJigsawOverlay(map) {
  const lines = [];
  lines.push(
    ...groupedVerticalLines((row, x) => map[row][x] !== map[row][x - 1]),
    ...groupedHorizontalLines((col, y) => map[y][col] !== map[y - 1][col]),
  );
  return { boxes: [], lines, dots: [], cageSums: {} };
}

function buildKillerOverlay(rules) {
  const meta = Variants.normalizeMetaConstraints('killer', rules.metaConstraints);
  const cellCage = new Array(81).fill(-1);
  const cageSums = {};
  meta.forEach((constraint, cageIndex) => {
    let labelCell = null;
    for (const cell of constraint.cells || []) {
      cellCage[cell.row * 9 + cell.column] = cageIndex;
      if (
        !labelCell
        || cell.row < labelCell.row
        || (cell.row === labelCell.row && cell.column < labelCell.column)
      ) {
        labelCell = cell;
      }
    }
    if (labelCell) cageSums[labelCell.row * 9 + labelCell.column] = constraint.sum;
  });
  const lines = [
    ...groupedVerticalLines(
      (row, x) => cellCage[row * 9 + x] !== cellCage[row * 9 + x - 1],
      () => 'cage',
    ),
    ...groupedHorizontalLines(
      (col, y) => cellCage[y * 9 + col] !== cellCage[(y - 1) * 9 + col],
      () => 'cage',
    ),
  ];
  return { boxes: [], lines, dots: [], cageSums };
}

function boxOverlay(windows) {
  const boxes = windows.map(([left, top]) => ({
    style: {
      left: pct(left),
      top: pct(top),
      width: pct(3),
      height: pct(3),
    },
  }));
  return { boxes, lines: [], dots: [], cageSums: {} };
}

function buildWindokuOverlay() {
  return boxOverlay([[1, 1], [1, 5], [5, 1], [5, 5]]);
}

function buildHyperOverlay() {
  return boxOverlay([[3, 1], [1, 3], [5, 3], [3, 5]]);
}

function centerPoint(row, col) {
  return {
    x: ((col + 0.5) / 9) * 100,
    y: ((row + 0.5) / 9) * 100,
  };
}

function buildThermoOverlay(rules) {
  const meta = Extra.normalizeMetaConstraints('thermo', rules.metaConstraints);
  const lines = [];
  const dots = [];
  for (const constraint of meta) {
    const cells = constraint.cells.map((cell) => centerPoint(cell.row, cell.column));
    if (!cells.length) continue;
    const bulb = cells[0];
    const size = (0.38 / 9) * 100;
    dots.push({
      kind: 'thermo',
      style: {
        left: `${bulb.x}%`,
        top: `${bulb.y}%`,
        width: `${size}%`,
        height: `${size}%`,
      },
    });
    for (let index = 1; index < cells.length; index += 1) {
      const from = cells[index - 1];
      const to = cells[index];
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const length = Math.sqrt(dx * dx + dy * dy);
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      lines.push({
        kind: 'thermo',
        className: 'is-thermo',
        style: {
          left: `${from.x}%`,
          top: `${from.y}%`,
          width: `${length}%`,
          height: '3rpx',
          transform: `rotate(${angle}deg)`,
          'transform-origin': '0 50%',
        },
      });
    }
  }
  return { boxes: [], lines, dots, cageSums: {} };
}

function buildConsecutiveOverlay(rules) {
  const meta = Variants.normalizeMetaConstraints('consecutive', rules.metaConstraints);
  const dots = [];
  for (const constraint of meta) {
    if (constraint.kind !== 'kropki') continue;
    const a = constraint.a;
    const b = constraint.b;
    let x;
    let y;
    if (a.row === b.row && Math.abs(a.column - b.column) === 1) {
      x = Math.max(a.column, b.column);
      y = a.row + 0.5;
    } else if (a.column === b.column && Math.abs(a.row - b.row) === 1) {
      x = a.column + 0.5;
      y = Math.max(a.row, b.row);
    } else {
      continue;
    }
    dots.push({
      kind: constraint.dot || 'white',
      style: { left: pct(x), top: pct(y) },
    });
  }
  return { boxes: [], lines: [], dots, cageSums: {} };
}

export function buildVariantOverlay(rules) {
  if (!rules || !rules.variant) {
    return { boxes: [], lines: [], dots: [], cageSums: {} };
  }
  if (rules.variant === 'windoku') return buildWindokuOverlay();
  if (rules.variant === 'hyper') return buildHyperOverlay();
  if (rules.variant === 'jigsaw') return buildJigsawOverlay(Variants.JIGSAW_REGION_MAP);
  if (rules.variant === 'consecutive') return buildConsecutiveOverlay(rules);
  if (rules.variant === 'killer') return buildKillerOverlay(rules);
  if (rules.variant === 'thermo') return buildThermoOverlay(rules);
  return { boxes: [], lines: [], dots: [], cageSums: {} };
}
