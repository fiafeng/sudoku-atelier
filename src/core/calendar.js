const WEEKDAY_LABELS = Object.freeze(['一', '二', '三', '四', '五', '六', '日']);

function pad2(value) {
  return String(value).padStart(2, '0');
}

export function dateKey(year, month, day) {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function shiftMonth(year, month, delta) {
  const date = new Date(year, month - 1 + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

export function normalizeMonth(year, month) {
  const date = new Date(year, month - 1, 1);
  return { year: date.getFullYear(), month: date.getMonth() + 1 };
}

export function parseDateKey(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return { year, month, day };
}

export function buildMonthWeeks(year, month, completed, today) {
  const first = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const cells = [];
  for (let index = 0; index < lead; index += 1) {
    cells.push({ day: 0, date: '', inMonth: false, completed: false, isToday: false, detail: null });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = dateKey(year, month, day);
    const detail = completed && typeof completed === 'object' ? completed[date] || null : null;
    cells.push({
      day,
      date,
      inMonth: true,
      completed: Boolean(detail),
      isToday: date === today,
      detail,
    });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ day: 0, date: '', inMonth: false, completed: false, isToday: false, detail: null });
  }
  const weeks = [];
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7));
  }
  return weeks;
}

export function monthCompletionCount(year, month, completed) {
  let count = 0;
  const daysInMonth = new Date(year, month, 0).getDate();
  for (let day = 1; day <= daysInMonth; day += 1) {
    if (completed && completed[dateKey(year, month, day)]) count += 1;
  }
  return count;
}

export { WEEKDAY_LABELS };
