import qrcode from 'qrcode-generator';
import * as Game from './game-api.js';
import { buildVariantOverlay } from './overlay.js';

const CARD = Object.freeze({
  width: 760,
  height: 1080,
  boardX: 70,
  boardY: 196,
  boardSize: 620,
  qrX: 60,
  qrY: 852,
  qrSize: 190,
});

function escapeXml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function createQr(text) {
  if (!text) return null;
  try {
    const qr = qrcode(0, 'M');
    qr.addData(String(text));
    qr.make();
    return qr;
  } catch (error) {
    return null;
  }
}

export function buildQrDataUrl(text) {
  const qr = createQr(text);
  return qr ? qr.createDataURL(8, 2) : '';
}

function percent(value) {
  const parsed = parseFloat(String(value || '').replace('%', ''));
  return Number.isFinite(parsed) ? parsed : 0;
}

function pxFromStyle(value, boardSize) {
  const raw = String(value || '');
  if (raw.endsWith('%')) return (percent(raw) / 100) * boardSize;
  const parsed = parseFloat(raw);
  return Number.isFinite(parsed) ? Math.max(1, parsed / 1.5) : 0;
}

function overlaySvg(rules, boardX, boardY, size) {
  const overlay = buildVariantOverlay(rules);
  const parts = [];
  for (const box of overlay.boxes || []) {
    const style = box.style || {};
    const x = boardX + (percent(style.left) / 100) * size;
    const y = boardY + (percent(style.top) / 100) * size;
    const width = (percent(style.width) / 100) * size;
    const height = (percent(style.height) / 100) * size;
    parts.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" fill="none" stroke="#1e7267" stroke-width="3" stroke-dasharray="9 7" opacity="0.8"/>`);
  }
  for (const line of overlay.lines || []) {
    const style = line.style || {};
    const x = boardX + (percent(style.left) / 100) * size;
    const y = boardY + (percent(style.top) / 100) * size;
    const theme = line.className && line.className.includes('is-thermo')
      ? { color: '#ad4934', opacity: 0.45 }
      : line.className && line.className.includes('is-cage')
        ? { color: '#ad4934', opacity: 1 }
        : { color: '#1f2a30', opacity: 0.8 };
    if (style.transform && String(style.transform).includes('rotate')) {
      const angle = Number(String(style.transform).replace(/[^0-9.-]/g, '')) || 0;
      const length = (percent(style.width) / 100) * size;
      const rad = (angle * Math.PI) / 180;
      const x2 = x + Math.cos(rad) * length;
      const y2 = y + Math.sin(rad) * length;
      parts.push(`<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${theme.color}" stroke-width="3" stroke-linecap="round" opacity="${theme.opacity}"/>`);
      continue;
    }
    const width = pxFromStyle(style.width, size);
    const height = pxFromStyle(style.height, size);
    parts.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" fill="${theme.color}" opacity="${theme.opacity}"/>`);
  }
  for (const dot of overlay.dots || []) {
    const style = dot.style || {};
    const x = boardX + (percent(style.left) / 100) * size;
    const y = boardY + (percent(style.top) / 100) * size;
    if (dot.kind === 'thermo') {
      const radius = (percent(style.width) / 100) * size / 2;
      parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${Math.max(2, radius).toFixed(1)}" fill="#f4dfd7" stroke="#ad4934" stroke-width="3" opacity="0.35"/>`);
    } else if (dot.kind === 'black') {
      parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" fill="#1f2a30"/>`);
    } else {
      parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" fill="#fff7ea" stroke="#1f2a30" stroke-width="2"/>`);
    }
  }
  return parts.join('');
}

export function buildBoardSvg(values, rulesInput, boardX, boardY, boardSize) {
  const cell = boardSize / 9;
  const scale = boardSize / 620;
  const rules = Game.normalizeRules(rulesInput || {});
  const overlay = buildVariantOverlay(rules);
  const parts = [`<rect x="${boardX}" y="${boardY}" width="${boardSize}" height="${boardSize}" fill="#fffdf8" stroke="#1f2a30" stroke-width="${Math.max(2, 4 * scale).toFixed(1)}"/>`];

  for (let boxRow = 0; boxRow < 3; boxRow += 1) {
    for (let boxCol = 0; boxCol < 3; boxCol += 1) {
      if ((boxRow + boxCol) % 2 === 0) continue;
      parts.push(`<rect x="${(boardX + boxCol * cell * 3).toFixed(1)}" y="${(boardY + boxRow * cell * 3).toFixed(1)}" width="${(cell * 3).toFixed(1)}" height="${(cell * 3).toFixed(1)}" fill="#f8f2e7"/>`);
    }
  }
  for (let index = 1; index < 9; index += 1) {
    const thick = index % 3 === 0;
    const stroke = thick ? '#1f2a30' : '#b7ada0';
    const width = thick ? Math.max(2, 4 * scale) : Math.max(1, 1.2 * scale);
    const x = boardX + index * cell;
    const y = boardY + index * cell;
    parts.push(`<line x1="${x.toFixed(2)}" y1="${boardY}" x2="${x.toFixed(2)}" y2="${boardY + boardSize}" stroke="${stroke}" stroke-width="${width.toFixed(1)}"/>`);
    parts.push(`<line x1="${boardX}" y1="${y.toFixed(2)}" x2="${boardX + boardSize}" y2="${y.toFixed(2)}" stroke="${stroke}" stroke-width="${width.toFixed(1)}"/>`);
  }

  parts.push(overlaySvg(rules, boardX, boardY, boardSize));

  const fontSize = 38 * scale;
  for (let index = 0; index < 81; index += 1) {
    const value = values[index];
    if (!value) continue;
    const row = Math.floor(index / 9);
    const col = index % 9;
    const x = boardX + col * cell + cell / 2;
    const y = boardY + row * cell + cell / 2;
    parts.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dy=".35em" font-family="Cambria, 'Songti SC', 'SimSun', Georgia, serif" font-size="${fontSize.toFixed(1)}" font-weight="700" fill="#1f2a30">${value}</text>`);
  }

  const sums = overlay.cageSums || {};
  for (const [index, sum] of Object.entries(sums)) {
    const cellIndex = Number(index);
    const x = boardX + (cellIndex % 9) * cell + 5 * scale;
    const y = boardY + Math.floor(cellIndex / 9) * cell + 21 * scale;
    parts.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="Arial, sans-serif" font-size="${(18 * scale).toFixed(1)}" font-weight="700" fill="#8f3726">${escapeXml(sum)}</text>`);
  }
  return parts.join('');
}

function qrSvg(text) {
  const qr = createQr(text);
  if (!qr) return { svg: '', modules: 0 };
  const { qrX, qrY, qrSize } = CARD;
  const count = qr.getModuleCount();
  const margin = 2;
  const cell = qrSize / (count + margin * 2);
  const parts = [`<rect x="${qrX}" y="${qrY}" width="${qrSize}" height="${qrSize}" fill="#fffdf8" stroke="#d6ccbc" stroke-width="1"/>`];
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (!qr.isDark(row, col)) continue;
      const x = qrX + (col + margin) * cell;
      const y = qrY + (row + margin) * cell;
      parts.push(`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}" fill="#1f2a30"/>`);
    }
  }
  return { svg: parts.join(''), modules: count };
}

export function buildShareCardSvg(game, shareUrl) {
  if (!game || !Array.isArray(game.puzzle) || game.puzzle.length !== 81) return '';
  const rules = Game.normalizeRules(game.rules || {});
  const mode = Game.getModeTitle(rules);
  const difficulty = game.difficulty === 'custom'
    ? '自定义'
    : Game.difficultyMeta(game.difficulty || 'medium').label;
  const clueCount = game.puzzle.filter((value) => value !== 0).length;
  const extraRuleLabels = Game.activeRuleKeys(rules).map((key) => {
    const meta = Game.ruleMeta(key);
    return meta ? meta.label : key;
  });
  const ruleLine = rules.variant
    ? (Game.VARIANT_DEFINITIONS[rules.variant] || {}).description || ''
    : extraRuleLabels.length ? `叠加规则：${extraRuleLabels.join('、')}` : '标准规则';
  const qr = qrSvg(shareUrl);
  const footerText = qr.modules
    ? '扫码打开同一道题'
    : (shareUrl ? '复制分享链接在浏览器打开' : '在数独工坊中打开');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD.width}" height="${CARD.height}" viewBox="0 0 ${CARD.width} ${CARD.height}">
  <rect width="${CARD.width}" height="${CARD.height}" rx="34" fill="#efe7da"/>
  <rect x="18" y="18" width="${CARD.width - 36}" height="${CARD.height - 36}" rx="26" fill="#fffdf8" stroke="#d6ccbc" stroke-width="2"/>
  <text x="${CARD.width / 2}" y="82" text-anchor="middle" font-family="'Songti SC', 'SimSun', Georgia, serif" font-size="46" font-weight="800" fill="#1f2a30">数独工坊</text>
  <text x="${CARD.width / 2}" y="126" text-anchor="middle" font-family="'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="25" font-weight="600" fill="#56636a">${escapeXml(mode)} · ${escapeXml(difficulty)} · ${clueCount} 个已知数</text>
  <text x="${CARD.width / 2}" y="160" text-anchor="middle" font-family="'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="20" fill="#8a8174">${escapeXml(ruleLine)}</text>
  ${buildBoardSvg(game.puzzle, rules, CARD.boardX, CARD.boardY, CARD.boardSize)}
  ${qr.svg}
  <text x="290" y="892" font-family="'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="25" font-weight="700" fill="#1f2a30">${escapeXml(footerText)}</text>
  <text x="290" y="932" font-family="'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="20" fill="#6c6559">把题目分享给朋友，打开后自动求解并校验唯一解。</text>
  <text x="290" y="966" font-family="'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="18" fill="#9a9387">答案不会出现在图片中。</text>
</svg>`;
}

export const SHARE_CARD_SIZE = CARD;
