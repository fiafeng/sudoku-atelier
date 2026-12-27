import * as Game from './game-api.js';
import { buildBoardSvg } from './share-card.js';

export const A4_SVG = Object.freeze({ width: 794, height: 1123 });

function escapeXml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function ruleLines(rules) {
  const normalized = Game.normalizeRules(rules || {});
  const standard = '标准数独：每行、每列、每个 3×3 宫内的数字都必须是 1–9 且不重复。';
  if (normalized.variant) {
    const definition = Game.VARIANT_DEFINITIONS[normalized.variant];
    return [standard, ...(definition ? [`${definition.label}：${definition.description}`] : [])];
  }
  return [
    standard,
    ...Game.activeRuleKeys(normalized).map((key) => {
      const meta = Game.ruleMeta(key);
      return `${meta.fullLabel}：${meta.description}`;
    }),
  ];
}

function textUnits(character) {
  return /[\u0000-\u00ff]/.test(character) ? 0.55 : 1;
}

function wrapText(text, maxUnits, maxLines) {
  const source = String(text || '');
  const lines = [];
  let line = '';
  let units = 0;
  for (const character of source) {
    const width = textUnits(character);
    if (units + width > maxUnits && line) {
      lines.push(line);
      line = '';
      units = 0;
      if (lines.length >= maxLines - 1) break;
    }
    line += character;
    units += width;
  }
  if (line) lines.push(line);
  if (lines.length === maxLines && source.length > lines.join('').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
  }
  return lines;
}

function buildPage(result, values, answer, index, total) {
  const rules = Game.normalizeRules(result.rules || {});
  const mode = Game.getModeTitle(rules);
  const difficulty = Game.DIFFICULTIES[result.difficulty]
    ? Game.DIFFICULTIES[result.difficulty].label
    : (answer ? '答案' : '自定义');
  const clues = Array.isArray(result.puzzle)
    ? result.puzzle.filter((value) => value !== 0).length
    : (result.clues || 0);
  const sequence = total > 1 ? `第 ${index + 1} / ${total} 题 · ` : '';
  const ruleTextLines = [];
  for (const rule of ruleLines(rules)) {
    for (const line of wrapText(rule, answer ? 58 : 52, 4)) ruleTextLines.push(line);
  }
  const boardSize = 640;
  const boardX = (A4_SVG.width - boardSize) / 2;
  const ruleTop = 148;
  const boardY = Math.max(238, ruleTop + ruleTextLines.length * 22 + 30);
  const title = answer ? `数独工坊 · ${mode} 答案` : `数独工坊 · ${mode}`;
  const subtitle = answer
    ? `${sequence}${difficulty}难度 · ${clues} 个已知数`
    : `${sequence}${difficulty}难度 · ${clues} 个已知数 · 唯一解`;
  const rulesSvg = ruleTextLines.map((line, lineIndex) => (
    `<text x="70" y="${(ruleTop + lineIndex * 22).toFixed(1)}" font-family="'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="15" fill="#56636a">${escapeXml(line)}</text>`
  )).join('\n');
  const footer = answer
    ? `答案页 · 第 ${index + 1} / ${total} 题 · 数独工坊`
    : '姓名：____________　　日期：____________　　数独工坊';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${A4_SVG.width}" height="${A4_SVG.height}" viewBox="0 0 ${A4_SVG.width} ${A4_SVG.height}">
  <rect width="${A4_SVG.width}" height="${A4_SVG.height}" fill="#fffdf8"/>
  <text x="${A4_SVG.width / 2}" y="76" text-anchor="middle" font-family="'Songti SC', 'SimSun', Georgia, serif" font-size="35" font-weight="800" fill="#1f2a30">${escapeXml(title)}</text>
  <text x="${A4_SVG.width / 2}" y="112" text-anchor="middle" font-family="'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="20" fill="#56636a">${escapeXml(subtitle)}</text>
  <line x1="70" y1="128" x2="${A4_SVG.width - 70}" y2="128" stroke="#d6ccbc" stroke-width="1.5"/>
  ${rulesSvg}
  ${buildBoardSvg(values, rules, boardX, boardY, boardSize)}
  <text x="${A4_SVG.width / 2}" y="1062" text-anchor="middle" font-family="'PingFang SC', 'Microsoft YaHei', sans-serif" font-size="15" fill="#8a8174">${escapeXml(footer)}</text>
</svg>`;
}

export function buildWorksheetSvgPages(results, includeAnswers) {
  const list = Array.isArray(results) ? results : [];
  const pages = [];
  for (let index = 0; index < list.length; index += 1) {
    pages.push(buildPage(list[index], list[index].puzzle, false, index, list.length));
  }
  if (includeAnswers) {
    for (let index = 0; index < list.length; index += 1) {
      pages.push(buildPage(list[index], list[index].solution, true, index, list.length));
    }
  }
  return pages;
}
