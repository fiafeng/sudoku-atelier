import LZString from 'lz-string';
import { normalizeStats } from './stats.js';
import { validateSavedGame } from './saved-game.js';

export const BACKUP_APP = 'sudoku-atelier';
export const BACKUP_KIND = 'backup';
export const BACKUP_VERSION = 1;
export const BACKUP_SCOPES = Object.freeze(['all', 'library', 'stats']);

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalizePrefs(value) {
  return isPlainObject(value) ? { ...value } : {};
}

function normalizeLibrary(value) {
  if (value === undefined || value === null) {
    return { version: 1, entries: [] };
  }
  if (!isPlainObject(value) || value.version !== 1 || !Array.isArray(value.entries)) return null;
  return {
    version: 1,
    entries: value.entries.filter((entry) => isPlainObject(entry)),
  };
}

function normalizeDaily(value) {
  if (value === undefined || value === null) return null;
  if (!isPlainObject(value)) return null;
  if (value.version !== undefined && value.version !== 1) return null;
  return value;
}

function backupStats(value) {
  if (value === undefined || value === null) return null;
  if (!isPlainObject(value)) return null;
  if (value.version !== undefined && value.version !== 1) return null;
  return normalizeStats(value);
}

export function buildBackupDocument(sections, meta) {
  const source = sections || {};
  const info = meta || {};
  return {
    app: BACKUP_APP,
    kind: BACKUP_KIND,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    appVersion: info.appVersion || '',
    data: {
      game: source.game || null,
      prefs: normalizePrefs(source.prefs),
      stats: source.stats || null,
      library: source.library || { version: 1, entries: [] },
      daily: source.daily || null,
    },
  };
}

export function summarizeBackup(data) {
  const stats = data && data.stats ? normalizeStats(data.stats) : normalizeStats(null);
  const entries = data && data.library && Array.isArray(data.library.entries)
    ? data.library.entries
    : [];
  return {
    hasGame: Boolean(data && data.game),
    libraryCount: entries.length,
    solved: stats.totalSolved,
    dailyCount: Object.keys(stats.daily.completed).length,
    favoriteCount: entries.filter((entry) => entry && entry.favorite).length,
  };
}

export function parseBackupText(text) {
  let document;
  try {
    document = JSON.parse(String(text || '').trim());
  } catch (error) {
    return { error: '备份 JSON 无法解析。' };
  }
  if (!isPlainObject(document) || document.kind !== BACKUP_KIND || document.app !== BACKUP_APP) {
    return { error: '这不是数独工坊的完整备份文件。' };
  }
  if (document.version !== BACKUP_VERSION) {
    return { error: `这个备份版本暂不支持（需要版本 ${BACKUP_VERSION}）。` };
  }
  if (!isPlainObject(document.data)) {
    return { error: '备份里没有可恢复的数据。' };
  }
  const raw = document.data;
  if (raw.game !== undefined && raw.game !== null) {
    if (!validateSavedGame(raw.game, { skipUniqueness: true })) {
      return { error: '备份里的当前对局数据无效。' };
    }
  }
  const library = normalizeLibrary(raw.library);
  if (!library) return { error: '备份里的题库数据格式无效。' };
  const stats = backupStats(raw.stats);
  if (raw.stats !== undefined && raw.stats !== null && !stats) {
    return { error: '备份里的战绩数据格式无效。' };
  }
  const daily = normalizeDaily(raw.daily);
  if (raw.daily !== undefined && raw.daily !== null && !daily) {
    return { error: '备份里的每日一题缓存格式无效。' };
  }
  const backup = {
    ...document,
    data: {
      game: raw.game || null,
      prefs: normalizePrefs(raw.prefs),
      stats,
      library,
      daily,
    },
  };
  return { backup, summary: summarizeBackup(backup.data) };
}

export function encodeBackupArchive(document) {
  return LZString.compressToBase64(JSON.stringify(document));
}

export function decodeBackupArchive(encoded) {
  if (typeof encoded !== 'string' || !encoded) {
    return { error: '没有找到安全快照。' };
  }
  let text = '';
  try {
    text = LZString.decompressFromBase64(encoded);
  } catch (error) {
    text = '';
  }
  if (!text) return { error: '安全快照已损坏。' };
  return parseBackupText(text);
}

export function scopeSummary(data, scope) {
  const summary = summarizeBackup(data);
  if (scope === 'library') {
    return { label: '题库', libraryCount: summary.libraryCount };
  }
  if (scope === 'stats') {
    return { label: '战绩与每日进度', solved: summary.solved, dailyCount: summary.dailyCount };
  }
  return {
    label: '全部数据',
    hasGame: summary.hasGame,
    libraryCount: summary.libraryCount,
    solved: summary.solved,
    dailyCount: summary.dailyCount,
  };
}

export function backupDownloadName(date) {
  const pad = (value) => String(value).padStart(2, '0');
  const now = date || new Date();
  return `sudoku-atelier-backup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.json`;
}
