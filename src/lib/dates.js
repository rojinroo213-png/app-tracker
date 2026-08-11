/** Date helpers. Everything is stored as an ISO `YYYY-MM-DD` string, no timezones. */

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const iso = (d) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (s, n) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};

export const todayISO = () => iso(new Date());

export const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const daysInYear = (y) => (isLeap(y) ? 366 : 365);

/** 1-based day of the year. */
export const dayOfYear = (s) => {
  const d = parse(s);
  const start = new Date(d.getFullYear(), 0, 1);
  return Math.round((d - start) / 86400000) + 1;
};

/** Monday = 0 … Sunday = 6. */
export const weekdayIndex = (s) => (parse(s).getDay() + 6) % 7;

/** ISO date of the Monday that starts this date's week. */
export const weekStart = (s) => addDays(s, -weekdayIndex(s));

export const monthIndex = (s) => Number(s.slice(5, 7)) - 1;
export const yearOf = (s) => Number(s.slice(0, 4));

/** Every ISO date from `from` to `to`, inclusive. */
export const dateRange = (from, to) => {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};

/** "9 Aug" / "9 Aug 2026" */
export const formatDay = (s, withYear = false) => {
  const d = parse(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${withYear ? ` ${d.getFullYear()}` : ''}`;
};

/** Fraction of the year elapsed, 0–1. */
export const yearProgress = (year, today) =>
  yearOf(today) > year ? 1 : yearOf(today) < year ? 0 : dayOfYear(today) / daysInYear(year);
