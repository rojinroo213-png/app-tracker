import { addDays, dayOfYear, daysInYear, todayISO, weekStart, weekdayIndex, weekdayNames } from './dates';

/** Generic numeric helpers, independent of what is being tracked. */

export const sum = (arr, f = (x) => x) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
export const avg = (arr, f = (x) => x) => (arr.length ? sum(arr, f) / arr.length : 0);
export const last = (arr) => arr[arr.length - 1];
export const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const round = (n, p = 2) => Math.round(n * 10 ** p) / 10 ** p;

/** Sum a value per calendar day → `{ 'YYYY-MM-DD': number }`. Feeds the heatmap. */
export function dailyTotals(items, f = () => 1, dateKey = 'date') {
  const map = {};
  items.forEach((it) => {
    const d = it[dateKey];
    if (d) map[d] = (map[d] || 0) + (Number(f(it)) || 0);
  });
  return map;
}

/** Count occurrences of a categorical field, biggest first, tail folded into "Other". */
export function breakdown(items, keyFn, valueFn = () => 1, maxSlices = 6) {
  const map = new Map();
  items.forEach((it) => {
    const k = keyFn(it) || '—';
    map.set(k, (map.get(k) || 0) + (Number(valueFn(it)) || 0));
  });
  const rows = [...map.entries()].map(([name, value]) => ({ name, value: round(value) })).sort((a, b) => b.value - a.value);
  if (rows.length <= maxSlices) return rows;
  const head = rows.slice(0, maxSlices - 1);
  head.push({ name: 'Other', value: round(sum(rows.slice(maxSlices - 1), (r) => r.value)) });
  return head;
}

/** Current and longest run of consecutive days that have at least one entry. */
export function streaks(items, today = todayISO(), dateKey = 'date') {
  const days = new Set(items.map((i) => i[dateKey]));
  if (!days.size) return { current: 0, longest: 0, activeDays: 0 };

  let current = 0;
  let cursor = days.has(today) ? today : addDays(today, -1);
  while (days.has(cursor)) { current += 1; cursor = addDays(cursor, -1); }

  const sorted = [...days].sort();
  let longest = 0;
  let run = 0;
  let prev = null;
  sorted.forEach((d) => {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  });
  return { current, longest, activeDays: days.size };
}

/** Share of days since 1 January that carry at least one entry. */
export function consistency(items, year, today = todayISO(), dateKey = 'date') {
  const elapsed = Math.max(1, dayOfYear(today));
  const days = new Set(items.map((i) => i[dateKey])).size;
  return { pct: clamp(days / elapsed), days, elapsed, total: daysInYear(year) };
}

/* ------------------------------------------------------------- correlation */

/** Pearson's r. Returns null rather than a number when there is too little to say. */
export function pearson(xs, ys) {
  const pairs = xs.map((x, i) => [x, ys[i]]).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  const n = pairs.length;
  if (n < 6) return null;
  const mx = avg(pairs, (p) => p[0]);
  const my = avg(pairs, (p) => p[1]);
  let num = 0;
  let dx = 0;
  let dy = 0;
  pairs.forEach(([a, b]) => {
    num += (a - mx) * (b - my);
    dx += (a - mx) ** 2;
    dy += (b - my) ** 2;
  });
  if (dx === 0 || dy === 0) return null;
  return round(num / Math.sqrt(dx * dy), 3);
}

/**
 * Align two trackers on the same weeks so they can be compared.
 * Only weeks where *both* have data are used — pairing a real value against an
 * assumed zero would invent a relationship that isn't in the log.
 */
export function alignWeekly(seriesA, seriesB) {
  const b = new Map(seriesB.map((r) => [r.key, r.value]));
  const xs = [];
  const ys = [];
  seriesA.forEach((r) => {
    const other = b.get(r.key);
    if (r.value != null && other != null) { xs.push(r.value); ys.push(other); }
  });
  return { xs, ys, weeks: xs.length };
}

export const strengthWord = (r) => {
  const a = Math.abs(r);
  if (a >= 0.7) return 'strong';
  if (a >= 0.5) return 'moderate';
  return 'mild';
};

/* ------------------------------------------------------------------ trend */

/**
 * Compare the most recent window against the one before it. `null` when either
 * side is too thin to support a claim.
 */
export function windowChange(values, today = todayISO(), days = 30) {
  const mid = addDays(today, -days);
  const start = addDays(today, -days * 2);
  const recent = values.filter((v) => v.date > mid);
  const prior = values.filter((v) => v.date > start && v.date <= mid);
  if (recent.length < 3 || prior.length < 3) return null;
  const a = avg(prior, (v) => v.value);
  const b = avg(recent, (v) => v.value);
  if (!a) return null;
  return { from: round(a), to: round(b), delta: round(b - a), pct: Math.round(((b - a) / Math.abs(a)) * 100), n: recent.length + prior.length };
}

/** Average value per weekday — the simplest honest "pattern" in a log. */
export function byWeekday(rows) {
  const buckets = Array.from({ length: 7 }, () => []);
  const names = weekdayNames();
  rows.forEach((r) => { if (r.value != null) buckets[weekdayIndex(r.date)].push(r.value); });
  return buckets.map((b, i) => ({ day: names[i], value: b.length ? round(avg(b)) : null, n: b.length }));
}

export { weekStart };
