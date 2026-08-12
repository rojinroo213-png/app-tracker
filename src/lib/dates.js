/** Date helpers. Everything is stored as an ISO `YYYY-MM-DD` string, no timezones. */

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Which day a week starts on is a preference, not a constant — Monday across most
 * of Europe, Sunday across much of the Americas and Asia. It is set once from the
 * profile and everything that buckets by week follows from `weekdayIndex`.
 */
let WEEK_STARTS_ON = 1; // 0 = Sunday, 1 = Monday
export const setWeekStart = (day) => { WEEK_STARTS_ON = day === 0 ? 0 : 1; };
export const weekStartsOn = () => WEEK_STARTS_ON;

/**
 * Day labels in the user's own week order. A function, not a constant — a constant
 * would be frozen at import time, before the profile has been read.
 */
export const weekdayNames = () =>
  Array.from({ length: 7 }, (_, i) => DAY_NAMES[(i + WEEK_STARTS_ON) % 7]);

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

/** 0 = the first day of *your* week, 6 = the last. */
export const weekdayIndex = (s) => (parse(s).getDay() - WEEK_STARTS_ON + 7) % 7;

/**
 * The calendar's own day number, 0 = Sunday … 6 = Saturday.
 *
 * Anything *stored* — like which days a tracker is due — uses this rather than the
 * display index, so switching your week start rearranges the pills without silently
 * moving Wednesday to Tuesday.
 */
export const absoluteDay = (s) => parse(s).getDay();

/** Turn a position in the displayed week row into that stored day number. */
export const absoluteDayAt = (displayIndex) => (displayIndex + WEEK_STARTS_ON) % 7;

/** ISO date of the Monday that starts this date's week. */
export const weekStart = (s) => addDays(s, -weekdayIndex(s));

export const monthIndex = (s) => Number(s.slice(5, 7)) - 1;
export const yearOf = (s) => Number(s.slice(0, 4));

/* ------------------------------------------------------------------ months */

export const startOfMonth = (s) => `${s.slice(0, 7)}-01`;

export const endOfMonth = (s) => {
  const d = parse(s);
  return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0));
};

export const addMonths = (s, n) => {
  const d = parse(s);
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  // Clamp the day so 31 Jan + 1 month lands on 28/29 Feb rather than spilling into March.
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), lastDay));
  return iso(target);
};

export const monthLabel = (s) => `${MONTHS[monthIndex(s)]} ${s.slice(0, 4)}`;

/**
 * The six-week grid a month calendar needs: the month's days plus the leading and
 * trailing days that complete the first and last weeks.
 */
export function monthGrid(anchor) {
  const first = startOfMonth(anchor);
  const start = addDays(first, -weekdayIndex(first));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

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
