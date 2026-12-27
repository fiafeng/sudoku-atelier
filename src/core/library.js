export const MAX_LIBRARY_TAGS = 5;
const MAX_TAG_LENGTH = 16;

export function sanitizeLibraryTags(tags) {
  if (!Array.isArray(tags)) return [];
  const result = [];
  for (const raw of tags) {
    const text = String(raw === undefined || raw === null ? '' : raw)
      .trim()
      .replace(/^#/, '')
      .slice(0, MAX_TAG_LENGTH);
    if (!text || result.includes(text)) continue;
    result.push(text);
    if (result.length >= MAX_LIBRARY_TAGS) break;
  }
  return result;
}

export function parseLibraryTagInput(text) {
  return sanitizeLibraryTags(String(text || '').split(/[,\uFF0C]+/));
}

function normalizeSearch(value) {
  return String(value || '').trim().toLowerCase();
}

export function filterLibraryEntries(entries, filters) {
  const source = Array.isArray(entries) ? entries : [];
  const options = filters || {};
  const search = normalizeSearch(options.search);
  const terms = search ? search.split(/\s+/).filter(Boolean) : [];
  const status = options.status || 'all';
  const difficulty = options.difficulty || '';
  const rule = options.rule || '';
  const tag = options.tag || '';
  const logic = options.logic || '';

  return source.filter((entry) => {
    if (!entry) return false;
    if (status === 'favorite' && !entry.favorite) return false;
    if (status === 'active' && entry.done) return false;
    if (status === 'done' && !entry.done) return false;
    if (difficulty && entry.difficultyKey !== difficulty) return false;
    if (rule && entry.ruleKey !== rule) return false;
    if (tag && !(Array.isArray(entry.tags) && entry.tags.includes(tag))) return false;
    if (logic && entry.logicKey !== logic) return false;
    if (terms.length) {
      const haystack = [
        entry.name,
        entry.meta,
        entry.difficultyLabel,
        entry.ruleLabel,
        entry.logicLabel,
        ...(Array.isArray(entry.tags) ? entry.tags : []),
      ].join(' ').toLowerCase();
      if (!terms.every((term) => haystack.includes(term))) return false;
    }
    return true;
  });
}
