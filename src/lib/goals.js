import { dayOfYear, daysInYear, todayISO, weekStart, addDays } from './dates';
import { exact } from './format';
import { aggregate, entriesFor, fieldOf, formatValue, periodKey } from './trackers';

/**
 * GOALS — a layer *on top of* trackers, never inside them.
 *
 * A tracker can exist happily with no goal at all: "I just want to know my weight"
 * must not force "I want to lose weight". So a goal points at a tracker and a field,
 * and a tracker knows nothing about whether a goal is watching it.
 */

export const GOAL_TYPES = {
  reach: {
    label: 'Reach a value',
    blurb: 'Move a measurement to a target by a date',
    example: 'Weight 59 → 54 kg by 31 December',
    needs: ['target', 'baseline', 'deadline'],
  },
  accumulate: {
    label: 'Add up to a total',
    blurb: 'Build a total across the period',
    example: '150 hours of Italian this year',
    needs: ['target', 'deadline'],
  },
  frequency: {
    label: 'Do it often enough',
    blurb: 'A number of times per week or month',
    example: 'Exercise 3 times a week',
    needs: ['target', 'per'],
  },
  maintain: {
    label: 'Hold a level',
    blurb: 'Keep an average at or above a value',
    example: 'Average 7.5 hours of sleep',
    needs: ['target'],
  },
  cap: {
    label: 'Stay under a limit',
    blurb: 'A budget or a ceiling',
    example: 'Under €33,000 of spending this year',
    needs: ['target', 'deadline'],
  },
};

export const GOAL_STATUSES = ['active', 'paused', 'completed', 'archived'];

/* ------------------------------------------------------------- evaluation */

const clamp = (n, lo = 0, hi = 1.5) => Math.min(hi, Math.max(lo, n));

/** How far through the goal's own window we are, 0–1. */
function windowProgress(goal, today) {
  if (goal.type === 'frequency' || goal.type === 'maintain') return 1;
  const start = goal.startDate || `${today.slice(0, 4)}-01-01`;
  const end = goal.deadline || `${today.slice(0, 4)}-12-31`;
  const total = Math.max(1, dayOfYear(end) - dayOfYear(start) + (Number(end.slice(0, 4)) - Number(start.slice(0, 4))) * daysInYear(Number(start.slice(0, 4))));
  const done = dayOfYear(today) - dayOfYear(start) + (Number(today.slice(0, 4)) - Number(start.slice(0, 4))) * daysInYear(Number(start.slice(0, 4)));
  return clamp(done / total, 0, 1);
}

const inWindow = (goal, e, today) => {
  const start = goal.startDate || `${today.slice(0, 4)}-01-01`;
  const end = goal.deadline || `${today.slice(0, 4)}-12-31`;
  return e.date >= start && e.date <= end;
};

/**
 * Evaluate one goal against the log.
 *
 * `pct` is how done it is. `pace` compares that against how much of the window has
 * passed — 50% done halfway through is 1.0. For `cap` the comparison inverts:
 * spending less than the calendar allows is the good direction.
 */
export function evaluateGoal(goal, tracker, entries, today = todayISO()) {
  const base = { ...goal, tracker, value: null, pct: 0, pace: 1, status: 'onTrack', enoughData: false };
  if (!tracker) return { ...base, missing: true };

  const mine = entriesFor(tracker.id, entries).filter((e) => inWindow(goal, e, today));
  const field = goal.field || tracker.primary;
  const elapsed = windowProgress(goal, today);
  base.enoughData = mine.length >= 3;

  let value = 0;
  let pct = 0;
  let pace = 1;
  let expected = null;

  // "24 books" counts entries; "150 hours" sums a field. The tracker's own
  // aggregate decides which, unless the goal says otherwise.
  const totalMode = goal.mode || (tracker.aggregate === 'count' ? 'count' : 'sum');

  switch (goal.type) {
    case 'accumulate': {
      value = aggregate(tracker, mine, field, totalMode) ?? 0;
      pct = goal.target ? value / goal.target : 0;
      expected = goal.target * elapsed;
      pace = expected ? clamp(value / expected) : 1;
      break;
    }
    case 'cap': {
      value = aggregate(tracker, mine, field, totalMode) ?? 0;
      pct = goal.target ? value / goal.target : 0;
      expected = goal.target * elapsed;
      pace = value <= 0 ? 1.5 : clamp(expected / value);
      break;
    }
    case 'reach': {
      value = aggregate(tracker, mine, field, 'latest');
      const start = Number(goal.baseline);
      const span = start - goal.target;
      pct = span === 0 || value == null ? 0 : (start - Number(value)) / span;
      expected = start + (goal.target - start) * elapsed;
      const denom = start - expected;
      pace = value == null ? 1 : denom === 0 ? 1 : clamp((start - Number(value)) / denom);
      break;
    }
    case 'maintain': {
      value = aggregate(tracker, mine, field, 'avg');
      pct = goal.target && value != null ? Number(value) / goal.target : 0;
      expected = goal.target;
      pace = goal.direction === 'below'
        ? value == null || Number(value) === 0 ? 1 : clamp(goal.target / Number(value))
        : clamp(pct);
      break;
    }
    case 'frequency': {
      // "3 times a week" is judged on completed periods, not on a half-finished one.
      const per = goal.per || 'week';
      const buckets = new Map();
      mine.forEach((e) => {
        const k = per === 'week' ? weekStart(e.date) : e.date.slice(0, 7);
        buckets.set(k, (buckets.get(k) || 0) + 1);
      });
      const currentKey = per === 'week' ? weekStart(today) : today.slice(0, 7);
      const completed = [...buckets.entries()].filter(([k]) => k !== currentKey);
      const hitRate = completed.length ? completed.filter(([, n]) => n >= goal.target).length / completed.length : 0;
      value = buckets.get(currentKey) || 0;
      pct = goal.target ? clamp(value / goal.target, 0, 1) : 0;
      expected = goal.target;
      pace = completed.length ? clamp(hitRate / 0.85) : 1;
      base.hitRate = hitRate;
      base.periodsHit = completed.filter(([, n]) => n >= goal.target).length;
      base.periodsTotal = completed.length;
      break;
    }
    default: break;
  }

  const remaining = goal.type === 'reach'
    ? Math.max(0, Math.abs(Number(value ?? goal.baseline) - goal.target))
    : Math.max(0, goal.target - value);

  return {
    ...base,
    value,
    expected,
    elapsed,
    pct: clamp(pct, 0, 1.5),
    pace,
    remaining,
    entryCount: mine.length,
    status: paceStatus(pace),
    field: fieldOf(tracker, field),
  };
}

export const paceStatus = (pace) =>
  pace >= 1.02 ? 'ahead' : pace >= 0.92 ? 'onTrack' : pace >= 0.78 ? 'behind' : 'atRisk';

export const STATUS_META = {
  ahead: { label: 'Ahead of pace', token: 'good', icon: '▲' },
  onTrack: { label: 'On pace', token: 'good', icon: '●' },
  behind: { label: 'Slipping', token: 'warning', icon: '▼' },
  atRisk: { label: 'At risk', token: 'critical', icon: '■' },
};

export const STATUS_META_CAP = {
  ahead: { label: 'Under budget', token: 'good', icon: '▲' },
  onTrack: { label: 'On budget', token: 'good', icon: '●' },
  behind: { label: 'Running hot', token: 'warning', icon: '▼' },
  atRisk: { label: 'Over the limit', token: 'critical', icon: '■' },
};

/** How a goal's current value reads in words. */
export function goalValueLabel(ev) {
  if (ev.value == null) return 'Nothing logged yet';
  const f = ev.field;
  const counting = (ev.mode || ev.tracker?.aggregate) === 'count';
  switch (ev.type) {
    case 'reach': return `${formatValue(f, ev.value)} → ${formatValue(f, ev.target)}`;
    case 'frequency': return `${ev.value} of ${ev.target} this ${ev.per || 'week'}`;
    case 'maintain': return `${formatValue(f, ev.value)} · aiming ${ev.direction === 'below' ? 'under' : 'at'} ${formatValue(f, ev.target)}`;
    default:
      return counting
        ? `${exact(ev.value)} of ${exact(ev.target)}`
        : `${formatValue(f, ev.value)} of ${formatValue(f, ev.target)}`;
  }
}

/* ------------------------------------------------- yearly classification */

/**
 * The four outcomes a review may report. Crucially, thin tracking is reported as
 * "not enough data" and never as failure — "you exercised 12 times" and "you logged
 * exercise 12 times" are different claims, and only the second one is evidenced.
 */
export function classifyGoal(ev) {
  if (!ev.enoughData) return 'notEnoughData';
  if (ev.type === 'maintain' || ev.type === 'frequency') {
    return ev.pace >= 0.92 ? 'maintained' : 'progressed';
  }
  if (ev.pct >= 1) return 'achieved';
  if (ev.pct >= 0.25) return 'progressed';
  return 'notEnoughData';
}

export const CLASSIFICATION = {
  achieved: { label: 'Achieved', token: 'good', blurb: 'Target met' },
  progressed: { label: 'Progressed', token: 'good', blurb: 'Real movement, not finished' },
  maintained: { label: 'Maintained', token: 'good', blurb: 'Held where you wanted it' },
  notEnoughData: { label: 'Not enough data', token: 'warning', blurb: 'Too little logged to judge' },
};

/** A default goal skeleton for a tracker, using whatever its template suggests. */
export function draftGoal(tracker, type, today = todayISO()) {
  const field = fieldOf(tracker);
  return {
    trackerId: tracker.id,
    field: tracker.primary,
    type,
    title: `${tracker.name} goal`,
    target: type === 'frequency' ? 3 : 100,
    baseline: '',
    per: 'week',
    direction: 'above',
    startDate: today,
    deadline: `${today.slice(0, 4)}-12-31`,
    status: 'active',
    unitLabel: field?.unit ?? '',
  };
}

export { periodKey, addDays };
