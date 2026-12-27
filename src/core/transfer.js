import LZString from 'lz-string';
import { APP_VERSION } from '../config.js';
import * as Game from './game-api.js';
import { buildVariantOverlay } from './overlay.js';

const CELL_COUNT = 81;

function isIntegerArray(value, length, min, max) {
  return Array.isArray(value)
    && value.length === length
    && value.every((item) => Number.isInteger(item) && item >= min && item <= max);
}

export function puzzleString(puzzle) {
  return puzzle.map((value) => value || 0).join('');
}

export function formatReadablePuzzle(puzzle) {
  const lines = [];
  for (let row = 0; row < 9; row += 1) {
    const cells = [];
    for (let col = 0; col < 9; col += 1) {
      if (col === 3 || col === 6) cells.push('|');
      cells.push(puzzle[row * 9 + col] || '.');
    }
    lines.push(cells.join(' '));
    if (row === 2 || row === 5) lines.push('------+-------+------');
  }
  return lines.join('\n');
}

export function parsePuzzleString(text) {
  const compact = String(text || '')
    .replace(/\s+/g, '')
    .replace(/[|+\-_]/g, '');
  if (!compact) return { error: '请先粘贴 81 位题面。' };
  if (!/^[0-9.]+$/.test(compact)) {
    return { error: '题面只能包含数字 0–9、空格（. 或 0）以及常见分隔符。' };
  }
  if (compact.length !== 81) {
    return { error: `题面需要正好 81 个字符，目前是 ${compact.length} 个。` };
  }
  const puzzle = Array.from(compact, (char) => (char === '.' ? 0 : Number(char)));
  if (!puzzle.some((value) => value === 0)) {
    return { error: '题面已经填满，至少需要保留一个空格。' };
  }
  return { puzzle };
}

function parseSolution(value) {
  let compact = '';
  if (Array.isArray(value)) {
    if (!isIntegerArray(value, CELL_COUNT, 1, 9)) return null;
    return value.slice();
  }
  compact = String(value || '').replace(/\s+/g, '');
  if (!/^[1-9]{81}$/.test(compact)) return null;
  return Array.from(compact, Number);
}

function parsePuzzleValue(value) {
  if (Array.isArray(value)) {
    if (!isIntegerArray(value, CELL_COUNT, 0, 9)) return null;
    if (!value.some((item) => item === 0)) return null;
    return value.slice();
  }
  const parsed = parsePuzzleString(value);
  return parsed.puzzle || null;
}

function validateGamePayload(puzzle, solution, rules) {
  if (!puzzle || !solution || !rules) return false;
  if (!Game.isRuleCombinationValid(rules)) return false;
  for (let index = 0; index < CELL_COUNT; index += 1) {
    if (puzzle[index] !== 0 && puzzle[index] !== solution[index]) return false;
  }
  return Game.isSolved(solution, rules);
}

function finalizeGameData(puzzle, rules, options) {
  const opts = options || {};
  if (!Game.isRuleCombinationValid(rules)) {
    return { error: '当前规则组合无效。' };
  }
  const solutions = Game.countSolutions(puzzle, rules, 2);
  if (solutions === 0) return { error: '无解：当前规则下不存在任何合法填法。' };
  if (solutions > 1) return { error: '存在多个解：无法确认唯一解，未导入。' };
  let solution = opts.solution || null;
  if (!solution || !validateGamePayload(puzzle, solution, rules)) {
    solution = Game.solve(puzzle, rules);
  }
  if (!solution || !validateGamePayload(puzzle, solution, rules)) {
    return { error: '求解失败，请检查题面。' };
  }
  const clues = puzzle.filter((value) => value !== 0).length;
  const difficulty = opts.difficulty === 'custom' || Game.difficultyMeta(opts.difficulty)
    ? opts.difficulty
    : 'custom';
  return {
    game: {
      version: 1,
      puzzle: puzzle.slice(),
      solution: solution.slice(),
      rules: Game.normalizeRules(rules),
      difficulty,
      clues,
      targetClues: clues,
      values: puzzle.slice(),
      notes: new Array(CELL_COUNT).fill(0),
      hints: 0,
      mistakes: 0,
      elapsed: 0,
      paused: false,
      revealed: false,
      solved: false,
      dailyDate: null,
      libraryId: null,
      logicRating: opts.logicRating || Game.rateLogic(puzzle, rules),
      customClues: false,
    },
  };
}

function encodeMetaConstraints(metaConstraints) {
  const json = JSON.stringify(metaConstraints || []);
  return encodeURIComponent(LZString.compressToEncodedURIComponent(json));
}

function decodeMetaConstraints(rawMeta, version) {
  if (!rawMeta) return [];
  let json;
  if (version === '2') {
    json = LZString.decompressFromEncodedURIComponent(rawMeta);
    if (!json) {
      // 兼容手工拼接或旧工具生成的 v2 链接。
      json = rawMeta;
    }
  } else {
    json = rawMeta;
  }
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : null;
  } catch (error) {
    return null;
  }
}

function parseRulesFromParams(params, version) {
  const variant = params.get('va') || '';
  if (variant) {
    const definition = Game.VARIANT_DEFINITIONS[variant];
    if (!definition) return null;
    let metaConstraints = [];
    const rawMeta = params.get('m');
    if (rawMeta) {
      metaConstraints = decodeMetaConstraints(rawMeta, version);
      if (!metaConstraints) return null;
    }
    if (definition.hasMeta && metaConstraints.length === 0) return null;
    return Game.normalizeRules({ variant, metaConstraints });
  }
  const rules = {};
  for (const key of (params.get('r') || '').split(',')) {
    const trimmed = key.trim();
    if (!trimmed) continue;
    if (!Game.RULE_KEYS.includes(trimmed)) return null;
    rules[trimmed] = true;
  }
  return Game.normalizeRules(rules);
}

function paramCandidates(text) {
  const source = String(text || '');
  const candidates = [];
  const queryIndex = source.indexOf('?');
  const hashIndex = source.indexOf('#');
  if (queryIndex >= 0) {
    const end = hashIndex > queryIndex ? hashIndex : source.length;
    candidates.push(source.slice(queryIndex + 1, end));
  }
  if (hashIndex >= 0) {
    let hash = source.slice(hashIndex + 1);
    if (hash.startsWith('?')) hash = hash.slice(1);
    if (hash && !hash.startsWith('/') && hash.includes('=')) candidates.push(hash);
  }
  if (candidates.length === 0 && source.includes('=')) candidates.push(source);
  return candidates;
}

function parseParamsString(text) {
  const params = new Map();
  for (const candidate of paramCandidates(text)) {
    for (const part of candidate.split('&')) {
      if (!part) continue;
      const separator = part.indexOf('=');
      const rawKey = separator >= 0 ? part.slice(0, separator) : part;
      const rawValue = separator >= 0 ? part.slice(separator + 1) : '';
      try {
        params.set(decodeURIComponent(rawKey), decodeURIComponent(rawValue.replace(/\+/g, ' ')));
      } catch (error) {
        // Keep malformed parameters out of the map.
      }
    }
    if (params.has('p')) break;
  }
  return params;
}

export function parseShareUrl(text) {
  const params = parseParamsString(text);
  if (!params.has('p')) {
    return { error: '这个链接里没有找到可读取的题面参数。' };
  }
  const version = params.get('v') || '1';
  if (version !== '1' && version !== '2') return { error: '分享链接版本不受支持。' };
  const parsedPuzzle = parsePuzzleString(params.get('p'));
  if (parsedPuzzle.error) return { error: parsedPuzzle.error };
  const rules = parseRulesFromParams(params, version);
  if (!rules) return { error: '分享链接中的规则组合无效。' };
  const solution = params.get('s') ? parseSolution(params.get('s')) : null;
  if (params.get('s') && !solution) return { error: '分享链接中的答案格式无效。' };
  return finalizeGameData(parsedPuzzle.puzzle, rules, {
    solution,
    difficulty: params.get('d') || 'custom',
  });
}

function parseJsonImport(text, fallbackRules) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    return { error: 'JSON 格式无法解析。' };
  }
  if (!data || typeof data !== 'object') return { error: 'JSON 中没有题目数据。' };
  const puzzleSource = data.puzzle !== undefined ? data.puzzle : data.puzzleString;
  const solutionSource = data.solution !== undefined ? data.solution : data.solutionString;
  const puzzle = puzzleSource !== undefined ? parsePuzzleValue(puzzleSource) : null;
  if (!puzzle) return { error: 'JSON 中的题面格式无效。' };
  let rules;
  if (data.rules && typeof data.rules === 'object') {
    rules = Game.normalizeRules(data.rules);
  } else if (data.variant) {
    rules = Game.normalizeRules({
      variant: data.variant,
      metaConstraints: data.metaConstraints || data.variantMeta || [],
    });
  } else {
    rules = fallbackRules;
  }
  if (!rules || !Game.isRuleCombinationValid(rules)) {
    return { error: 'JSON 中的规则组合无效。' };
  }
  const solution = solutionSource !== undefined ? parseSolution(solutionSource) : null;
  return finalizeGameData(puzzle, rules, {
    solution,
    difficulty: data.difficulty || 'custom',
  });
}

export function parseImportText(text, fallbackRules) {
  const source = String(text || '').trim();
  if (!source) return { error: '请先粘贴 81 位题面、分享链接或导出的 JSON。' };
  if (/^[\[{]/.test(source)) return parseJsonImport(source, fallbackRules);
  if (/https?:\/\//i.test(source) || /(?:^|[?#&])p=/.test(source)) {
    return parseShareUrl(source);
  }
  const parsed = parsePuzzleString(source);
  if (parsed.error) return { error: parsed.error };
  if (!fallbackRules || !Game.isRuleCombinationValid(fallbackRules)) {
    return { error: '请选择有效的规则组合。' };
  }
  return finalizeGameData(parsed.puzzle, fallbackRules, { difficulty: 'custom' });
}

export function buildShareUrl(game, baseUrl) {
  if (!game || !game.puzzle) return '';
  const base = String(baseUrl || '').replace(/[?#].*$/, '');
  const rules = Game.normalizeRules(game.rules || {});
  const parts = [
    'v=2',
    `p=${puzzleString(game.puzzle)}`,
    `d=${encodeURIComponent(game.difficulty || 'custom')}`,
  ];
  if (rules.variant) {
    parts.push(`va=${encodeURIComponent(rules.variant)}`);
    const meta = rules.metaConstraints || [];
    if (meta.length) parts.push(`m=${encodeMetaConstraints(meta)}`);
  } else {
    const keys = Game.activeRuleKeys(rules);
    if (keys.length) parts.push(`r=${encodeURIComponent(keys.join(','))}`);
  }
  return `${base}?${parts.join('&')}`;
}

export function buildExportJson(game, extra) {
  const rules = Game.normalizeRules(game.rules || {});
  const activeRules = Game.activeRuleKeys(rules);
  const opts = extra || {};
  return JSON.stringify({
    generator: '数独工坊',
    generatorVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    difficulty: game.difficulty,
    difficultyLabel: opts.difficultyLabel || game.difficulty,
    clues: game.clues,
    rules,
    activeRules,
    ruleLabels: activeRules.map((key) => Game.ruleMeta(key).fullLabel),
    variant: rules.variant || null,
    variantMeta: rules.variant ? rules.metaConstraints || [] : null,
    puzzle: game.puzzle.slice(),
    solution: game.solution.slice(),
    puzzleString: puzzleString(game.puzzle),
    solutionString: game.solution.join(''),
  }, null, 2);
}

export function buildPrintableHtml(payload) {
  const opts = payload || {};
  const results = Array.isArray(opts.results) ? opts.results : [];
  const includeAnswers = Boolean(opts.includeAnswers);
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => {
    if (char === '&') return '&amp;';
    if (char === '<') return '&lt;';
    if (char === '>') return '&gt;';
    if (char === '"') return '&quot;';
    return '&#39;';
  });
  const ruleLines = (rules) => {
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
  };
  const styleFromOverlay = (style) => Object.entries(style || {}).map(
    ([key, value]) => `${key}:${String(value).replace(/([0-9.]+)rpx/g, (_, number) => `${Math.max(1, Number(number) / 1.5)}px`)}`,
  ).join(';');
  const boardHtml = (values, rules, answer) => {
    const overlay = buildVariantOverlay(rules);
    let cells = '';
    for (let index = 0; index < CELL_COUNT; index += 1) {
      const row = Math.floor(index / 9);
      const col = index % 9;
      const parts = ['print-cell'];
      if (col === 2 || col === 5) parts.push('box-right');
      if (row === 2 || row === 5) parts.push('box-bottom');
      const sum = overlay.cageSums && overlay.cageSums[index] !== undefined
        ? `<i class="print-cage-sum">${escapeHtml(overlay.cageSums[index])}</i>`
        : '';
      const value = values[index] ? `<b>${values[index]}</b>` : '';
      cells += `<div class="${parts.join(' ')}">${sum}${value}</div>`;
    }
    let layers = '';
    for (const box of overlay.boxes || []) {
      layers += `<div class="print-window" style="${styleFromOverlay(box.style)}"></div>`;
    }
    for (const line of overlay.lines || []) {
      layers += `<div class="print-line ${line.className}" style="${styleFromOverlay(line.style)}"></div>`;
    }
    for (const dot of overlay.dots || []) {
      layers += `<div class="print-dot is-${dot.kind || 'white'}" style="${styleFromOverlay(dot.style)}"></div>`;
    }
    return `<div class="print-board${answer ? ' print-answer-board' : ''}">
      <div class="print-grid">${cells}</div>
      <div class="print-overlay">${layers}</div>
    </div>`;
  };
  const puzzlePages = results.map((result, index) => {
    const rules = Game.normalizeRules(result.rules || {});
    const definition = rules.variant ? Game.VARIANT_DEFINITIONS[rules.variant] : null;
    const mode = Game.getModeTitle(rules);
    const difficultyLabel = Game.DIFFICULTIES[result.difficulty]
      ? Game.DIFFICULTIES[result.difficulty].label
      : (result.difficultyLabel || '自定义');
    const clueCount = Number.isInteger(result.clues)
      ? result.clues
      : result.puzzle.filter((value) => value !== 0).length;
    const rulesText = ruleLines(rules).map((line) => `<div>${escapeHtml(line)}</div>`).join('');
    const sequence = results.length > 1 ? `第 ${index + 1} / ${results.length} 题 · ` : '';
    return `<section class="print-page">
      <header class="print-header">
        <h1>数独工坊 · ${escapeHtml(mode)}</h1>
        <p>${escapeHtml(`${sequence}${difficultyLabel}难度 · ${clueCount} 个已知数 · 唯一解`)}</p>
        <div class="print-rules">${rulesText}</div>
      </header>
      ${boardHtml(result.puzzle, rules, false)}
      <footer class="print-footer">${definition ? `${escapeHtml(definition.label)}　` : ''}姓名：____________　　日期：____________　　数独工坊</footer>
    </section>`;
  }).join('');
  const answerPages = includeAnswers ? results.map((result, index) => {
    const rules = Game.normalizeRules(result.rules || {});
    const difficultyLabel = Game.DIFFICULTIES[result.difficulty]
      ? Game.DIFFICULTIES[result.difficulty].label
      : (result.difficultyLabel || '自定义');
    return `<section class="print-page print-answer-page">
      <header class="print-header">
        <h1>数独工坊 · 答案</h1>
        <p>${escapeHtml(`第 ${index + 1} / ${results.length} 题 · ${Game.getModeTitle(rules)} · ${difficultyLabel}难度`)}</p>
      </header>
      ${boardHtml(result.solution, rules, true)}
      <footer class="print-footer">答案第 ${index + 1} 页 · 数独工坊</footer>
    </section>`;
  }).join('') : '';

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>数独工坊 · 打印</title>
<style>
@page { size: A4; margin: 14mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; color: #172024; background: #fff; }
body { font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.print-page { width: 180mm; min-height: 267mm; margin: 0 auto 18mm; page-break-after: always; break-after: page; }
.print-page:last-child { page-break-after: auto; break-after: auto; }
.print-header { margin-bottom: 7mm; }
.print-header h1 { margin: 0; font-size: 22px; font-weight: 800; }
.print-header p { margin: 4px 0 0; font-size: 12px; color: #4e5a61; }
.print-rules { margin-top: 7px; font-size: 10.5px; line-height: 1.55; color: #4e5a61; }
.print-board { position: relative; width: 180mm; height: 180mm; border: 2px solid #172024; background: #fff; }
.print-grid { display: grid; grid-template-columns: repeat(9, 1fr); grid-template-rows: repeat(9, 1fr); width: 100%; height: 100%; }
.print-cell { position: relative; display: flex; align-items: center; justify-content: center; border-right: 1px solid #879299; border-bottom: 1px solid #879299; font-size: 25px; font-weight: 600; }
.print-cell:nth-child(9n) { border-right: 0; }
.print-cell:nth-child(n+73) { border-bottom: 0; }
.print-cell.box-right { border-right: 2px solid #172024; }
.print-cell.box-bottom { border-bottom: 2px solid #172024; }
.print-cell b { font-weight: 700; }
.print-answer-board .print-cell b { color: #173b45; }
.print-cage-sum { position: absolute; top: 2px; left: 3px; font-size: 11px; font-weight: 800; font-style: normal; color: #8f3726; }
.print-overlay { position: absolute; inset: 0; pointer-events: none; z-index: 2; }
.print-window { position: absolute; border: 1.5px dashed #1e7267; }
.print-line { position: absolute; background: #172024; }
.print-line.is-cage { background: #a43f2a; }
.print-line.is-thermo { opacity: .45; border-radius: 999px; background: #a43f2a; }
.print-dot { position: absolute; width: 3.2mm; height: 3.2mm; border-radius: 50%; transform: translate(-50%, -50%); }
.print-dot.is-white { border: 1.5px solid #172024; background: #fff7ea; }
.print-dot.is-black { background: #172024; }
.print-dot.is-thermo { border: 1.5px solid #a43f2a; background: #f2d7ca; opacity: .35; }
.print-footer { margin-top: 6mm; font-size: 11px; color: #4e5a61; letter-spacing: .5px; }
.print-answer-page .print-header { margin-bottom: 6mm; }
@media print { .print-page { margin: 0; } }
</style>
</head>
<body>
${puzzlePages}${answerPages}
</body>
</html>`;
}

export function printHtmlDocument(html) {
  if (typeof document === 'undefined' || !document.body) return false;
  try {
    const frameId = 'sudoku-print-frame';
    let frame = document.getElementById(frameId);
    if (!frame) {
      frame = document.createElement('iframe');
      frame.id = frameId;
      frame.setAttribute('aria-hidden', 'true');
      frame.style.position = 'fixed';
      frame.style.right = '0';
      frame.style.bottom = '0';
      frame.style.width = '1px';
      frame.style.height = '1px';
      frame.style.border = '0';
      frame.style.opacity = '0';
      document.body.appendChild(frame);
    }
    const frameWindow = frame.contentWindow;
    const frameDocument = frameWindow.document;
    frameDocument.open();
    frameDocument.write(html);
    frameDocument.close();
    const print = () => {
      try {
        frameWindow.focus();
        frameWindow.print();
      } catch (error) {
        // The browser may block printing in embedded or restricted contexts.
      }
    };
    if (frame.contentDocument && frame.contentDocument.readyState === 'complete') {
      setTimeout(print, 80);
    } else {
      frame.addEventListener('load', () => setTimeout(print, 80), { once: true });
    }
    return true;
  } catch (error) {
    return false;
  }
}

export function downloadTextFile(filename, text, mime) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') return false;
  try {
    const blob = new Blob([text], { type: mime || 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch (error) {
    return false;
  }
}
