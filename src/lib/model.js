/** Everything the screens derive from the saved records. Nothing here is stored. */
import { CAT, sleepMinutes } from '../data/categories';
import { iso, addDays, addMonths, dateRange, endOfMonth, parse, startOfMonth, weekStart, MONTHS } from './dates';

/* ----------------------------------------------------------------- time */

export const toMin = (t) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : 0);
export const toTime = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const clock = (t, fmt) => {
  if (!t) return '';
  if (fmt !== '12') return t;
  const h = Number(t.slice(0, 2));
  return `${h % 12 || 12}:${t.slice(3, 5)} ${h < 12 ? 'am' : 'pm'}`;
};
export const longDay = (d) => parse(d).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
export const shortDay = (d, today) => (d === today ? 'Today' : d === addDays(today, 1) ? 'Tomorrow' : d === addDays(today, -1) ? 'Yesterday'
  : `${parse(d).toLocaleDateString('en-GB', { weekday: 'short' })} ${parse(d).getDate()} ${MONTHS[parse(d).getMonth()]}`);

export const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);

/* ---------------------------------------------------------------- tasks */

/** Does this task land on this day? Repeating tasks recur from their first date. */
export function occursOn(task, date) {
  if (!task.date) return false;
  if (!task.repeat || task.repeat === 'none') return task.date === date;
  if (date < task.date) return false;
  if (task.repeat === 'daily') return true;
  if (task.repeat === 'weekly') return parse(date).getDay() === parse(task.date).getDay();
  return date.slice(8) === task.date.slice(8); // monthly
}
export const isRepeating = (t) => Boolean(t.repeat && t.repeat !== 'none');
export const isDone = (t, date) => (isRepeating(t) ? (t.doneDates ?? []).includes(date) : Boolean(t.done));
export const isSkipped = (t, date) => (isRepeating(t) ? (t.skippedDates ?? []).includes(date) : Boolean(t.notDone));
const without = (list, date) => (list ?? []).filter((d) => d !== date);
export const toggleDone = (t, date) => {
  if (!isRepeating(t)) return { ...t, done: !t.done, doneAt: t.done ? undefined : date, notDone: undefined };
  const had = (t.doneDates ?? []).includes(date);
  return { ...t, doneDates: had ? without(t.doneDates, date) : [...(t.doneDates ?? []), date], skippedDates: without(t.skippedDates, date) };
};
/** "I did not do this one": it stops counting as overdue but stays on record. */
export const toggleSkipped = (t, date) => {
  if (!isRepeating(t)) return { ...t, notDone: t.notDone ? undefined : true, done: false, doneAt: undefined };
  const had = (t.skippedDates ?? []).includes(date);
  return { ...t, skippedDates: had ? without(t.skippedDates, date) : [...(t.skippedDates ?? []), date], doneDates: without(t.doneDates, date) };
};
/** The task's slot has gone by and nobody has said what happened. */
export function isMissed(t, date, now = new Date()) {
  const day = isRepeating(t) ? date : t.date;
  if (!day || (isRepeating(t) && !occursOn(t, day)) || isDone(t, day) || isSkipped(t, day)) return false;
  const today = iso(now);
  if (day !== today) return day < today;
  return Boolean(t.time) && toMin(t.time) + (Number(t.duration) || 30) <= now.getHours() * 60 + now.getMinutes();
}
export const tasksOn = (tasks, date) => tasks.filter((t) => occursOn(t, date));
export const overdue = (tasks, today) => tasks.filter((t) => !isRepeating(t) && !t.done && !t.notDone && t.date && t.date < today);

/* -------------------------------------------------------- one day, merged */

/** Events, timed tasks and logged activities for a day, in time order. */
export function dayItems({ tasks, events, logs }, external, date, { withLogs = true } = {}) {
  const out = [];
  events.filter((e) => occursOn(e, date)).forEach((e) => out.push({ kind: 'event', id: e.id, time: e.start, end: e.end, title: e.title, sub: e.location, cat: e.cat, ref: e }));
  (external ?? []).filter((e) => e.date === date).forEach((e) => out.push({ kind: 'external', id: e.id, time: e.start, end: e.end, title: e.title, sub: e.location || e.source, cat: 'work', ref: e }));
  tasksOn(tasks, date).forEach((t) => out.push({
    kind: 'task', id: t.id, skipped: isSkipped(t, date), time: t.time, end: t.time && t.duration ? toTime(toMin(t.time) + Number(t.duration)) : '',
    title: t.title, sub: t.desc || t.notes, cat: t.cat, priority: t.priority, done: isDone(t, date), ref: t,
  }));
  if (withLogs) {
    logs.filter((l) => l.date === date).forEach((l) => out.push({
      kind: 'activity', id: l.id, time: l.time, title: l.title, sub: l.summary || CAT[l.cat]?.detail(l.data), cat: l.cat, done: true, ref: l,
    }));
  }
  return out.sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
}

/** Free gaps inside working hours, skipping lunch and everything already booked. */
export function freeSlots(items, hours, from = 0) {
  const busy = items.filter((i) => i.time && i.kind !== 'activity')
    .map((i) => [toMin(i.time), i.end ? toMin(i.end) : toMin(i.time) + 30]);
  if (hours.lunchStart && hours.lunchEnd) busy.push([toMin(hours.lunchStart), toMin(hours.lunchEnd)]);
  busy.sort((a, b) => a[0] - b[0]);
  const out = [];
  let at = Math.max(toMin(hours.start), from);
  for (const [s, e] of busy) {
    if (s - at >= 15) out.push([at, Math.min(s, toMin(hours.end))]);
    at = Math.max(at, e);
  }
  if (toMin(hours.end) - at >= 15) out.push([at, toMin(hours.end)]);
  return out.filter(([s, e]) => e > s);
}

/* ---------------------------------------------------------------- goals */

export function goalRange(goal, today) {
  if (goal.frame === 'week') return [weekStart(today), addDays(weekStart(today), 6)];
  if (goal.frame === 'month') return [startOfMonth(today), endOfMonth(today)];
  return [goal.start || goal.createdAt?.slice(0, 10) || '0000', goal.end || '9999'];
}

/** The unit a goal is measured in points at one form field. */
const UNIT_KEYS = { km: 'distance', pages: 'pages', lessons: 'lessons', steps: 'steps', kg: 'weight', lb: 'weight', ml: 'water' };

const goalKey = (goal) => {
  if (goal.key) return goal.key;
  const unit = (goal.unit || '').toLowerCase();
  if (unit === 'hours') return goal.cat === 'sleep' ? 'asleep' : 'minutes';
  return UNIT_KEYS[unit];
};

/** Readings of the goal's field inside its time window, oldest first. */
function goalReadings(goal, logs, today) {
  const [from, to] = goalRange(goal, today);
  const key = goalKey(goal);
  const scale = goal.scale || (goal.unit === 'hours' ? 60 : goal.unit === 'lb' ? 1 / 2.20462 : 1);
  return logs.filter((l) => l.cat === goal.cat && l.date >= from && l.date <= to)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .map((l) => ({ date: l.date, value: Number(reading(l, key)) / scale }))
    .filter((r) => r.value);
}

const round1 = (n) => Math.round(n * 10) / 10;

export function goalValue(goal, logs, today) {
  const [from, to] = goalRange(goal, today);
  const mine = logs.filter((l) => l.cat === goal.cat && l.date >= from && l.date <= to);
  // A level to reach is the latest reading; a level to hold is the average day.
  if (goal.type === 'reach') return round1(goalReadings(goal, logs, today).at(-1)?.value ?? (Number(goal.initial) || 0));
  if (goal.type === 'maintain' && goalKey(goal)) {
    const days = new Map();
    const average = ['weight', 'mood', 'energy', 'stress', 'anxiety', 'satisfaction', 'balance'].includes(goalKey(goal));
    goalReadings(goal, logs, today).forEach((r) => days.set(r.date, [...(days.get(r.date) ?? []), r.value]));
    const perDay = [...days.values()].map((v) => v.reduce((a, b) => a + b, 0) / (average ? v.length : 1));
    return perDay.length ? round1(perDay.reduce((a, b) => a + b, 0) / perDay.length) : 0;
  }
  if (goal.key) return round1(goalReadings(goal, logs, today).reduce((a, r) => a + r.value, Number(goal.initial) || 0));
  const sum = (k) => mine.reduce((a, l) => a + (Number(l.data?.[k]) || 0), 0);
  const unit = (goal.unit || '').toLowerCase();
  let auto = 0;
  if (goal.type === 'times' || /^(times|sessions|entries|meals)$/.test(unit)) auto = mine.length;
  else if (unit === 'km') auto = sum('distance');
  else if (unit === 'books') auto = mine.filter((l) => l.data.finished === 'Yes').length;
  else if (unit === 'pages') auto = sum('pages');
  else if (unit === 'lessons') auto = sum('lessons');
  else if (unit === 'steps') auto = sum('steps');
  else if (unit === 'ml') auto = sum('water');
  else if (unit === 'episodes') auto = mine.reduce((a, l) => a + (Number(l.data.episodes) || 1), 0);
  else if (unit === 'hours') auto = mine.reduce((a, l) => a + (goal.cat === 'sleep' ? sleepMinutes(l.data) : Number(l.data.minutes) || 0), 0) / 60;
  else if (goal.cat === 'finance') auto = mine.filter((l) => l.data.type === (goal.type === 'under' ? 'Expense' : 'Savings')).reduce((a, l) => a + (Number(l.data.amount) || 0), 0);
  return Math.round((auto + (Number(goal.initial) || 0)) * 10) / 10;
}

export function goalStatus(goal, logs, today) {
  const value = goalValue(goal, logs, today);
  const target = Number(goal.target) || 1;
  const unit = goal.unit || '';
  if (goal.type === 'reach') {
    // Works in both directions: losing weight and building up savings.
    const first = goalReadings(goal, logs, today)[0]?.value;
    const start = goal.baseline ?? first ?? 0;
    const has = value > 0;
    const done = Boolean(goal.done) || (has && (start > target ? value <= target : value >= target));
    const span = start - target;
    const pct = done ? 100 : has && span ? Math.max(0, Math.min(100, Math.round(((start - value) / span) * 100))) : 0;
    return { value, target, pct, done, behind: false, note: done ? 'Reached' : has ? `${round1(Math.abs(value - target))} ${unit} to go` : 'Log it to start tracking' };
  }
  if (goal.type === 'maintain') {
    const behind = value > 0 && value < target * 0.97;
    const note = !value ? 'Nothing logged yet' : behind ? `${round1(target - value)} ${unit} under your level` : 'Holding steady';
    return { value, target, pct: Math.min(100, Math.round((value / target) * 100)), done: Boolean(goal.done), behind, note };
  }
  const pct = Math.min(100, Math.round((value / target) * 100));
  const [from, to] = goalRange(goal, today);
  const done = Boolean(goal.done) || (goal.type !== 'under' && pct >= 100);
  let note = `${Math.max(0, Math.round((target - value) * 10) / 10)} ${goal.unit || ''} to go`;
  let behind = false;
  if (goal.type === 'under') {
    behind = value > target;
    note = behind ? `${Math.round(value - target)} over the limit` : `${Math.round(target - value)} left to spend`;
  } else if (to < '9999' && from > '0000' && !done) {
    const span = dateRange(from, to).length;
    const gone = Math.max(0, Math.min(span, dateRange(from, today < to ? today : to).length));
    behind = value + 0.001 < (target * Math.max(0, gone - 1)) / span * 0.9;
    note = `${behind ? 'Behind' : 'On pace'} · ${note}`;
  }
  return { value, target, pct, done, behind, note: done ? 'Reached' : note };
}

/* -------------------------------------------------------------- insights */

const reading = (log, key) => {
  const d = log.data ?? {};
  if (key === 'asleep') return sleepMinutes(d) || null;
  if (key === 'spend') return d.type === 'Expense' ? Number(d.amount) : null;
  if (key === 'income') return d.type === 'Income' ? Number(d.amount) : null;
  if (key === 'saved') return d.type === 'Savings' ? Number(d.amount) : null;
  return d[key] === '' || d[key] == null ? null : d[key];
};

export function measure(logs, key, mode) {
  if (mode === 'count') return logs.length;
  const vals = logs.map((l) => reading(l, key)).filter((v) => v != null);
  if (mode === 'countFilled') return vals.length;
  if (!vals.length) return mode === 'sum' || mode === 'hours' ? 0 : null;
  const total = vals.reduce((a, v) => a + (Number(v) || 0), 0);
  const r = (n) => Math.round(n * 10) / 10;
  if (mode === 'sum') return r(total);
  if (mode === 'hours') return r(total / 60);
  if (mode === 'avg') return r(total / vals.length);
  if (mode === 'avgHours') return r(total / vals.length / 60);
  return r(Number(vals[vals.length - 1])); // latest
}

export const SPANS = [['7d', '7 days'], ['30d', '30 days'], ['12m', '12 months']];

/** Chart buckets for a span: days for a week, five-day blocks for a month, months for a year. */
export function buckets(today, span) {
  if (span === '7d') {
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(today, i - 6);
      return { label: 'SMTWTFS'[parse(d).getDay()], from: d, to: d };
    });
  }
  if (span === '30d') {
    return Array.from({ length: 6 }, (_, i) => {
      const from = addDays(today, -29 + i * 5);
      return { label: `${parse(from).getDate()}/${parse(from).getMonth() + 1}`, from, to: addDays(from, 4) };
    });
  }
  return Array.from({ length: 12 }, (_, i) => {
    const m = addMonths(startOfMonth(today), i - 11);
    return { label: MONTHS[parse(m).getMonth()][0], from: m, to: endOfMonth(m) };
  });
}

export const between = (list, from, to) => list.filter((l) => l.date >= from && l.date <= to);

export function series(logs, today, span, key, mode) {
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  return buckets(today, span).map((b) => ({ label: b.label, value: measure(between(sorted, b.from, b.to), key, mode) ?? 0 }));
}

export function streak(logs, today) {
  const days = new Set(logs.map((l) => l.date));
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) { n += 1; d = addDays(d, -1); }
  return n;
}

/** Only reports a link between two things when there is enough shared data. */
export function patterns(logs) {
  const byDay = (cat, f) => {
    const m = new Map();
    logs.filter((l) => l.cat === cat).forEach((l) => { const v = f(l); if (v) m.set(l.date, v); });
    return m;
  };
  const sleep = byDay('sleep', (l) => sleepMinutes(l.data) / 60);
  const energy = byDay('health', (l) => Number(l.data.energy));
  const out = [];
  const shared = [...energy.keys()].filter((d) => sleep.has(d));
  const long = shared.filter((d) => sleep.get(d) >= 7).map((d) => energy.get(d));
  const short = shared.filter((d) => sleep.get(d) < 7).map((d) => energy.get(d));
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  if (long.length >= 5 && short.length >= 5 && Math.abs(avg(long) - avg(short)) >= 0.5) {
    out.push({
      cat: 'sleep',
      text: `Your energy was ${avg(long) > avg(short) ? 'higher' : 'lower'} on days you slept 7 h or more.`,
      basis: `From ${shared.length} days with both logged. A pattern, not proof of cause.`,
    });
  }
  return out;
}

/* --------------------------------------------------------- notifications */

export function notices({ tasks, events, projects, profile }, today) {
  const n = profile.notify;
  const missed = n.missed ? [
    ...tasksOn(tasks, today).filter((t) => isMissed(t, today)).map((t) => ({ id: t.id, kind: 'task', title: t.title, sub: `Was due at ${t.time}`, ref: t })),
    ...overdue(tasks, today).map((t) => ({ id: t.id, kind: 'task', title: t.title, sub: `Overdue since ${shortDay(t.date, today).toLowerCase()}`, ref: t })),
  ] : [];
  const upcoming = n.deadlines ? [
    ...tasks.filter((t) => !t.done && !t.notDone && t.date && !isRepeating(t) && t.date >= today && t.date <= addDays(today, 7) && !isMissed(t, today))
      .map((t) => ({ id: t.id, kind: 'task', title: t.title, sub: `${shortDay(t.date, today)}${t.time ? ` at ${t.time}` : ''}`, ref: t })),
    ...projects.filter((p) => p.deadline && p.deadline >= today && p.deadline <= addDays(today, 30))
      .map((p) => ({ id: p.id, kind: 'project', title: p.name, sub: `Due ${shortDay(p.deadline, today)}`, ref: p })),
  ] : [];
  const soon = [today, addDays(today, 1)];
  const reminders = n.reminders ? soon.flatMap((d) => events.filter((e) => occursOn(e, d))
    .map((e) => ({ id: e.id, key: `${e.id}_${d}`, kind: 'event', title: e.title, sub: `${shortDay(d, today)}${e.start ? ` at ${e.start}` : ''}`, ref: e }))) : [];
  return { missed, upcoming, reminders, count: missed.length + reminders.length };
}
