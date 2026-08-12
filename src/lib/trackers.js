import { MONTHS, absoluteDay, addDays, formatDay, monthIndex, weekStart, weekdayIndex } from './dates';
import { currencySymbol, exact, money } from './format';

/**
 * The tracker engine.
 *
 * A tracker says *what* is observed, *how* it is recorded and *how often*. Entries
 * are the raw log. Everything the dashboard shows is derived from these two by the
 * functions below — nothing is stored pre-aggregated.
 */

/* --------------------------------------------------------------- periods */

const quarterOf = (iso) => Math.floor(monthIndex(iso) / 3) + 1;

/** The bucket a date belongs to for a given frequency — the unit of "already logged". */
export function periodKey(frequency, date) {
  switch (frequency) {
    case 'weekly': return `w:${weekStart(date)}`;
    case 'monthly': return `m:${date.slice(0, 7)}`;
    case 'quarterly': return `q:${date.slice(0, 4)}-${quarterOf(date)}`;
    case 'yearly': return `y:${date.slice(0, 4)}`;
    case 'once': return 'once';
    default: return `d:${date}`; // daily, custom, event
  }
}

export const periodLabel = (frequency, date) => {
  switch (frequency) {
    case 'weekly': return `week of ${formatDay(weekStart(date))}`;
    case 'monthly': return `${MONTHS[monthIndex(date)]} ${date.slice(0, 4)}`;
    case 'quarterly': return `Q${quarterOf(date)} ${date.slice(0, 4)}`;
    case 'yearly': return date.slice(0, 4);
    case 'once': return 'ever';
    default: return formatDay(date);
  }
};

/**
 * Whether a periodic tracker should be *asked for* on this date.
 *
 * A monthly review shouldn't nag on the 3rd. Periodic trackers stay quiet until an
 * anchor near the end of their period, then stay due until logged. They remain
 * loggable at any time from Quick add — "not due" means "not asked for", never
 * "not allowed".
 */
function inDueWindow(frequency, date, tracker) {
  const dom = Number(date.slice(8, 10));
  switch (frequency) {
    case 'daily':
    case 'manyPerDay': return true;
    // Stored as calendar day numbers, so this is unaffected by the week-start setting.
    case 'custom': return (tracker.daysOfWeek ?? []).includes(absoluteDay(date));
    case 'weekly': return weekdayIndex(date) >= 4; // Friday onward
    case 'monthly': return dom >= 25;
    case 'quarterly': return (monthIndex(date) + 1) % 3 === 0 && dom >= 25;
    case 'yearly': return monthIndex(date) === 11;
    case 'once': return true;
    default: return false; // event — never scheduled
  }
}

/**
 * Four states, not two. `notDue` is what keeps the daily surface from becoming a
 * giant checklist of everything the user has ever chosen to track.
 */
export function trackerStatus(tracker, entries, date) {
  if (tracker.archived) return 'notDue';
  const key = periodKey(tracker.frequency, date);
  const logged = entries.some((e) => e.trackerId === tracker.id && periodKey(tracker.frequency, e.date) === key);
  if (logged) return 'logged';
  if (tracker.frequency === 'event') return 'optional';
  if (!inDueWindow(tracker.frequency, date, tracker)) return 'notDue';
  return tracker.required ? 'due' : 'optional';
}

export const STATUS_LABEL = {
  logged: 'Logged',
  due: 'Planned for today',
  optional: 'Optional',
  notDue: 'Not due',
};

/** Entries belonging to the same period as `date` for this tracker. */
export const entriesInPeriod = (tracker, entries, date) => {
  const key = periodKey(tracker.frequency, date);
  return entries.filter((e) => e.trackerId === tracker.id && periodKey(tracker.frequency, e.date) === key);
};

export const entriesFor = (trackerId, entries) => entries.filter((e) => e.trackerId === trackerId);

/* ------------------------------------------------------------ aggregation */

const numeric = (v) => {
  if (typeof v === 'boolean') return v ? 1 : 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Field types that can be charted and aggregated. */
export const NUMERIC_TYPES = new Set(['number', 'mass', 'hoursMinutes', 'duration', 'rating', 'count', 'amount', 'distance']);
export const isNumericField = (field) => NUMERIC_TYPES.has(field?.type);

/**
 * An entry marked `none` records that the thing did *not* happen that day.
 * That is real information — "I did not train today" is an answer — but it must
 * never be averaged or summed as if it were a zero-valued session.
 */
export const isNone = (entry) => Boolean(entry?.none);

/**
 * Turn a set of entries into one number, the way this tracker means it:
 * sum (minutes, money), avg (ratings), latest (a weight, a state), count (events).
 */
export function aggregate(tracker, entries, field = tracker.primary, mode = tracker.aggregate) {
  const real = entries.filter((e) => !isNone(e)); // "nothing today" is not a zero
  if (!real.length) return null;
  const vals = real.map((e) => e.values?.[field]);
  // An unanswered rating is 0, which is not a score of zero — leave it out.
  const isRating = fieldOf(tracker, field)?.type === 'rating';
  const usable = (v) => v !== '' && v != null && !(isRating && Number(v) === 0);

  switch (mode) {
    case 'sum': return round(vals.reduce((a, v) => a + numeric(v), 0));
    case 'avg': {
      const nums = vals.filter(usable).map(numeric);
      return nums.length ? round(nums.reduce((a, b) => a + b, 0) / nums.length) : null;
    }
    case 'count': return vals.filter((v) => v !== '' && v != null && v !== false && v !== 0).length;
    case 'latest':
    default: {
      const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
      for (let i = sorted.length - 1; i >= 0; i -= 1) {
        const v = sorted[i].values?.[field];
        if (v !== '' && v != null) return typeof v === 'number' ? round(v) : v;
      }
      return null;
    }
  }
}

const round = (n, places = 2) => Math.round(n * 10 ** places) / 10 ** places;

/** Field definition lookup, tolerating a tracker whose fields changed. */
export const fieldOf = (tracker, key = tracker.primary) => tracker.fields.find((f) => f.key === key) ?? tracker.fields[0];

/* ------------------------------------------------------------- formatting */

export function formatValue(field, value) {
  if (value === '' || value == null) return '—';
  switch (field?.type) {
    case 'duration': {
      const m = Math.round(numeric(value));
      const h = Math.floor(m / 60);
      return h ? `${h}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`;
    }
    // Stored as decimal hours, read back the way people actually say it.
    case 'hoursMinutes': {
      const totalMin = Math.round(numeric(value) * 60);
      const h = Math.floor(totalMin / 60);
      return h ? `${h}h${totalMin % 60 ? ` ${totalMin % 60}m` : ''}` : `${totalMin}m`;
    }
    // Stored as decimal kilograms; 57.7 is 57 kg 700 g.
    case 'mass': {
      const kg = Math.floor(numeric(value));
      const g = Math.round((numeric(value) - kg) * 1000);
      return g ? `${kg} kg ${g} g` : `${kg} kg`;
    }
    case 'amount': return money(value);
    case 'rating': {
      const n = Math.round(numeric(value));
      if (!n) return 'Not answered'; // 0 is "unanswered", never a score
      const label = field.anchors?.[n - 1];
      return label ? `${label} (${exact(value)}/${field.max ?? 5})` : `${exact(value)} / ${field.max ?? 5}`;
    }
    case 'boolean': return value ? 'Yes' : 'No';
    case 'distance': return `${exact(value)} km`;
    // A count of things is a whole number even when it came from an average.
    case 'count': return exact(Math.round(numeric(value)));
    case 'number': return `${exact(value)}${field.unit ? ` ${field.unit}` : ''}`;
    case 'time': return String(value);
    default: return String(value);
  }
}

/** Compact form for stat tiles and axis labels — no unit repetition. */
export function formatCompact(field, value) {
  if (value === '' || value == null) return '—';
  if (field?.type === 'amount') return money(value);
  if (field?.type === 'count') return exact(Math.round(numeric(value)));
  if (field?.type === 'boolean') return value ? 'Yes' : 'No';
  if (field?.type === 'mass') return `${round(numeric(value), 1)} kg`;
  if (field?.type === 'hoursMinutes') return `${round(numeric(value), 1)}h`;
  if (field?.type === 'duration') {
    const h = numeric(value) / 60;
    return h >= 1 ? `${round(h, 1)}h` : `${Math.round(numeric(value))}m`;
  }
  return exact(value);
}

export const unitOf = (field) => {
  if (!field) return '';
  if (field.type === 'duration') return 'min';
  if (field.type === 'hoursMinutes') return 'hours';
  if (field.type === 'mass') return 'kg';
  if (field.type === 'amount') return currencySymbol();
  if (field.type === 'distance') return 'km';
  if (field.type === 'rating') return `/ ${field.max ?? 5}`;
  return field.unit ?? '';
};

/** One-line summary of an entry, for the timeline and log tables. */
export function summarise(tracker, entry) {
  if (isNone(entry)) return 'Nothing this day';
  const parts = tracker.fields
    .filter((f) => {
      const v = entry.values?.[f.key];
      if (v === '' || v == null) return false;
      if (f.type === 'boolean' && !v) return false;
      if (f.type === 'rating' && !Number(v)) return false; // unanswered adds nothing
      return true;
    })
    .slice(0, 3)
    .map((f) => (f.type === 'boolean' ? f.label : `${formatValue(f, entry.values[f.key])}`));
  return parts.join(' · ') || 'logged';
}

/* ----------------------------------------------------------- blank values */

export function blankValues(tracker, previous) {
  const out = {};
  const carry = new Set(['category', 'number', 'mass']);
  tracker.fields.forEach((f) => {
    if (previous && previous[f.key] != null && previous[f.key] !== '' && carry.has(f.type)) {
      // Weight and the like barely change between entries — start from last time.
      out[f.key] = previous[f.key];
      return;
    }
    switch (f.type) {
      case 'boolean': out[f.key] = false; break;
      case 'category': out[f.key] = f.options?.[0] ?? ''; break;
      // 0 means "not answered". Pre-filling the middle would invent a rating
      // for anyone who skipped the question.
      case 'rating': out[f.key] = 0; break;
      default: out[f.key] = '';
    }
  });
  return out;
}

/* ---------------------------------------------------------------- series */

/** Bucket key for charting at a chosen grain. */
const grainKey = (grain, date) => {
  if (grain === 'day') return date;
  if (grain === 'week') return weekStart(date);
  if (grain === 'month') return date.slice(0, 7);
  return date.slice(0, 4);
};

/** Every bucket key between two dates, so empty periods stay visible as gaps. */
function spanKeys(grain, from, to) {
  if (!from || !to) return [];
  const keys = [];
  if (grain === 'day') {
    for (let d = from; d <= to; d = addDays(d, 1)) keys.push(d);
  } else if (grain === 'week') {
    for (let d = weekStart(from); d <= to; d = addDays(d, 7)) keys.push(d);
  } else if (grain === 'month') {
    let y = Number(from.slice(0, 4));
    let m = Number(from.slice(5, 7));
    const ey = Number(to.slice(0, 4));
    const em = Number(to.slice(5, 7));
    while (y < ey || (y === ey && m <= em)) {
      keys.push(`${y}-${String(m).padStart(2, '0')}`);
      m += 1;
      if (m > 12) { m = 1; y += 1; }
    }
  } else {
    for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y += 1) keys.push(String(y));
  }
  return keys;
}

const grainLabel = (grain, key) => {
  if (grain === 'day') return formatDay(key);
  if (grain === 'week') return formatDay(key);
  if (grain === 'month') return `${MONTHS[Number(key.slice(5, 7)) - 1]}`;
  return key;
};

/**
 * A tracker's history as chart-ready rows, with empty buckets filled in so a gap
 * reads as a gap rather than as a straight line between two distant points.
 */
export function series(tracker, entries, { grain = 'month', from, to, field = tracker.primary, mode = tracker.aggregate } = {}) {
  const mine = entriesFor(tracker.id, entries).filter((e) => (!from || e.date >= from) && (!to || e.date <= to));
  const buckets = new Map(spanKeys(grain, from, to).map((k) => [k, []]));

  mine.forEach((e) => {
    const k = grainKey(grain, e.date);
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(e);
  });

  return [...buckets.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, rows]) => ({
      key,
      label: grainLabel(grain, key),
      value: rows.length ? aggregate(tracker, rows, field, mode) : null,
      count: rows.length,
    }));
}

/** Distribution of a categorical field — the honest way to split a tracker without hue. */
export function distribution(tracker, entries, field) {
  const map = new Map();
  entriesFor(tracker.id, entries).forEach((e) => {
    const k = e.values?.[field];
    if (k === '' || k == null) return;
    const weight = tracker.aggregate === 'sum' ? numeric(e.values?.[tracker.primary]) : 1;
    map.set(k, (map.get(k) || 0) + weight);
  });
  return [...map.entries()].map(([name, value]) => ({ name, value: round(value) })).sort((a, b) => b.value - a.value);
}
