import { addDays, dateRange, dayOfYear, todayISO, weekdayIndex } from '../lib/dates';
import { nextSlot } from './areas';
import { TEMPLATE_BY_ID } from './taxonomy';

/**
 * A lived-in demo year.
 *
 * This is *starter* data, not fixtures: it creates real trackers from the catalogue
 * and real entries against them, so everything it produces is editable, deletable
 * and indistinguishable from something you logged yourself. "Start fresh" in Profile
 * clears it.
 *
 * Seeded (mulberry32) so a given day always produces the same numbers — the charts
 * stay still while you work.
 */

const mulberry32 = (a) => () => {
  a |= 0; a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const between = (r, lo, hi) => lo + r() * (hi - lo);
const iBetween = (r, lo, hi) => Math.round(between(r, lo, hi));
const round = (n, p = 1) => Number(n.toFixed(p));
const wave = (day, period, phase = 0) => Math.sin(((day + phase) / period) * Math.PI * 2);

let seq = 0;
const id = (p) => `${p}_demo${(seq++).toString(36)}`;

/** Trackers the demo person keeps, in the order they were set up. */
const DEMO_TRACKERS = [
  ['weight', { required: true }],
  ['exercise', { purpose: 'habit' }],
  ['sleep', { required: true }],
  ['steps', {}],
  ['mood', { required: true }],
  ['energy', {}],
  ['language', { required: true, purpose: 'goal' }],
  ['bookfinished', {}],
  ['readingtime', { required: false }],
  // Weekdays only, so Saturdays don't read as days this person failed to work.
  ['deepwork', { required: true, frequency: 'custom', frequencyEdited: true, daysOfWeek: [1, 2, 3, 4, 5] }],
  ['worksat', {}],
  ['expense', {}],
  ['income', {}],
  ['partnertime', {}],
  ['relcheckin', {}],
  ['friendtime', {}],
];

const SPEND_HABITS = [
  ['Groceries', 0.42, 18, 72],
  ['Eating out', 0.3, 9, 46],
  ['Transport', 0.16, 3, 28],
  ['Shopping', 0.09, 15, 145],
  ['Health', 0.05, 8, 90],
  ['Sport', 0.06, 6, 60],
  ['Books', 0.07, 9, 28],
];

const SPEND_FIXED = [['Rent', 1, 1150], ['Subscriptions', 4, 45], ['Sport', 2, 35], ['Transport', 3, 59]];

const EXERCISES = [
  ['Running', [4, 12], [28, 70]],
  ['Gym', [0, 0], [45, 85]],
  ['Cycling', [12, 38], [40, 95]],
  ['Swimming', [1, 2.4], [35, 55]],
  ['Football', [5, 9], [60, 90]],
  ['Yoga', [0, 0], [25, 50]],
];

const BOOKS = [
  ['Thinking in Systems', 'Donella Meadows', 240, 'Non-fiction', 5],
  ['The Design of Everyday Things', 'Don Norman', 368, 'Design', 4],
  ['Klara and the Sun', 'Kazuo Ishiguro', 320, 'Fiction', 4],
  ['Deep Work', 'Cal Newport', 304, 'Career', 5],
  ['Der Vorleser', 'Bernhard Schlink', 207, 'Language', 3],
  ['Refactoring UI', 'Wathan & Schoger', 218, 'Design', 5],
  ['Piranesi', 'Susanna Clarke', 245, 'Fiction', 5],
  ['Why We Sleep', 'Matthew Walker', 368, 'Health', 4],
  ['Project Hail Mary', 'Andy Weir', 476, 'Fiction', 5],
  ['Atomic Habits', 'James Clear', 320, 'Health', 4],
  ['Shape Up', 'Ryan Singer', 143, 'Career', 4],
  ['La sombra del viento', 'Carlos Ruiz Zafón', 487, 'Language', 5],
  ['Breath', 'James Nestor', 304, 'Health', 4],
];

const FRIENDS = ['Anna', 'Mert', 'Sofia', 'Jonas', 'Leyla', 'Tom'];

export function buildDemo(today = todayISO()) {
  seq = 0;
  const year = Number(today.slice(0, 4));
  const start = `${year}-01-01`;
  const end = today > `${year}-12-31` ? `${year}-12-31` : today;

  /* -------- trackers -------- */
  const trackers = DEMO_TRACKERS.map(([templateId, overrides]) => {
    const t = TEMPLATE_BY_ID[templateId];
    return {
      id: id('tr'),
      templateId: t.id,
      areaId: t.areaId,
      subArea: t.subArea,
      name: t.name,
      kind: t.kind,
      frequency: t.frequency,
      purpose: t.purpose,
      fields: t.fields.map((f) => ({ ...f })),
      primary: t.primary,
      aggregate: t.aggregate,
      source: t.source,
      required: t.frequency === 'daily',
      daysOfWeek: [],
      archived: false,
      createdAt: start,
      ...overrides,
    };
  });

  const T = Object.fromEntries(trackers.map((t) => [t.templateId, t.id]));

  const areas = {};
  trackers.forEach((t) => {
    if (!areas[t.areaId]) areas[t.areaId] = { slot: nextSlot(areas), activatedAt: start };
  });

  /* -------- entries -------- */
  const entries = [];
  const add = (trackerId, date, values) => entries.push({ id: id('en'), trackerId, date, values });

  let weight = 82.4;

  dateRange(start, end).forEach((date) => {
    const doy = dayOfYear(date);
    const r = mulberry32(doy * 7919 + year);
    const wd = weekdayIndex(date);
    const dom = Number(date.slice(8, 10));
    const holiday = doy > 185 && doy < 215;
    const season = wave(doy, 365, -60) * 0.18;
    const consistency = 0.62 + season - (holiday ? 0.3 : 0);

    // Body
    weight = round(82.4 - 0.0215 * doy + wave(doy, 30) * 0.35 + between(r, -0.32, 0.32), 1);
    const sleep = round(Math.min(9.4, Math.max(4.9, 7.15 + wave(doy, 45) * 0.5 + between(r, -1, 1))), 1);
    if (r() < (holiday ? 0.6 : 0.9)) add(T.weight, date, { value: weight });
    if (r() < 0.88) add(T.sleep, date, { hours: sleep, quality: Math.min(5, Math.max(1, Math.round(sleep - 3.4))), bedtime: '' });
    if (r() < 0.82) add(T.steps, date, { value: iBetween(r, 4200, wd >= 5 ? 16500 : 13000) });

    // Mind
    const energy = Math.min(5, Math.max(1, Math.round((3.2 + sleep * 0.62 + between(r, -1.1, 1.1)) / 2)));
    if (r() < 0.86) add(T.mood, date, { value: Math.min(5, Math.max(1, Math.round(3.5 + wave(doy, 60) * 0.8 + between(r, -0.9, 0.9)))), why: '' });
    if (r() < 0.8) add(T.energy, date, { value: energy });

    // Movement — including the rest days, recorded rather than left blank.
    if (r() >= consistency && wd !== 3 && r() < 0.5) {
      entries.push({ id: id('en'), trackerId: T.exercise, date, values: {}, none: true });
    } else if (r() < consistency && wd !== 3) {
      const [name, dist, mins] = pick(r, wd >= 5 ? EXERCISES : EXERCISES.slice(0, 4));
      const long = wd >= 5 ? 1.25 : 1;
      add(T.exercise, date, {
        type: name,
        minutes: Math.round(between(r, mins[0], mins[1]) * long),
        distanceKm: dist[1] ? round(between(r, dist[0], dist[1]) * long, 1) : '',
        intensity: iBetween(r, 2, 5),
      });
    }

    // Learning
    if (r() < consistency + 0.16) {
      const minutes = Math.round(between(r, 20, wd >= 5 ? 95 : 55));
      add(T.language, date, {
        language: r() < 0.68 ? 'German' : 'Spanish',
        minutes,
        skill: pick(r, ['Speaking', 'Listening', 'Reading', 'Grammar', 'Vocabulary']),
        newWords: Math.max(0, Math.round(minutes * between(r, 0.18, 0.5))),
      });
    }
    if (r() < 0.45) add(T.readingtime, date, { minutes: iBetween(r, 15, 70), what: '' });

    // Work — weekdays, nothing on holiday
    if (!holiday && (wd < 5 ? r() < 0.94 : r() < 0.14)) {
      add(T.deepwork, date, { hours: round(Math.max(0.5, between(r, 2.4, 6.4) + wave(doy, 120) * 0.5), 1), on: '' });
    }
    if (wd === 4 && !holiday) {
      add(T.worksat, date, { value: Math.min(10, Math.max(3, Math.round(6.6 + wave(doy, 150) * 1.6 + between(r, -1.2, 1.2)))) });
    }

    // Money
    SPEND_FIXED.forEach(([category, onDay, amount]) => {
      if (dom === onDay) add(T.expense, date, { amount, category, note: '' });
    });
    SPEND_HABITS.forEach(([category, chance, lo, hi]) => {
      if (r() < chance * (holiday ? 1.35 : 1)) add(T.expense, date, { amount: round(between(r, lo, hi), 2), category, note: '' });
    });
    if (holiday && r() < 0.24) add(T.expense, date, { amount: round(between(r, 120, 620), 2), category: 'Travel', note: 'Summer trip' });
    if (dom === 28) add(T.income, date, { amount: 3850, category: 'Salary', note: '' });
    if (r() < 0.035) add(T.income, date, { amount: round(between(r, 240, 980), 2), category: 'Freelance', note: '' });

    // Relationships & social
    if (r() < (wd >= 4 ? 0.85 : 0.42)) {
      const big = wd >= 4 && r() < 0.55;
      add(T.partnertime, date, {
        minutes: Math.round(between(r, big ? 120 : 30, big ? 300 : 110)),
        connection: Math.min(5, Math.max(2, Math.round(3.7 + wave(doy, 90) * 0.7 + between(r, -0.6, 0.6)))),
        friction: r() < 0.09,
        note: '',
      });
    }
    if (r() < (wd >= 4 ? 0.34 : 0.12)) {
      add(T.friendtime, date, {
        who: pick(r, FRIENDS),
        minutes: iBetween(r, 60, 300),
        what: pick(r, ['Meal', 'Drinks', 'Call', 'Walk', 'Activity']),
        quality: iBetween(r, 3, 5),
      });
    }

    // Monthly relationship check-in, on the 26th
    if (dom === 26) {
      add(T.relcheckin, date, { value: Math.min(5, Math.max(2, Math.round(4 + wave(doy, 120) * 0.6 + between(r, -0.5, 0.5)))), notes: '' });
    }
  });

  // Books finished, spread across the year so far
  const finished = Math.min(BOOKS.length, Math.max(1, Math.round((dayOfYear(end) / 365) * 21)));
  BOOKS.slice(0, finished).forEach(([title, author, pages, category, rating], i) => {
    const date = addDays(start, Math.min(dayOfYear(end) - 1, Math.round(((i + 0.75) / finished) * (dayOfYear(end) - 1))));
    add(T.bookfinished, date, { title, author, pages, category, rating });
  });

  /* -------- goals — one of every type -------- */
  const goals = [
    { id: id('gl'), trackerId: T.weight, field: 'value', type: 'reach', title: 'Get to 74 kg',
      target: 74, baseline: 82.4, startDate: start, deadline: `${year}-12-31` },
    { id: id('gl'), trackerId: T.exercise, field: 'minutes', type: 'frequency', title: 'Train three times a week',
      target: 3, per: 'week', startDate: start, deadline: `${year}-12-31` },
    { id: id('gl'), trackerId: T.sleep, field: 'hours', type: 'maintain', title: 'Average 7.5 hours of sleep',
      target: 7.5, direction: 'above', startDate: start, deadline: `${year}-12-31` },
    { id: id('gl'), trackerId: T.steps, field: 'value', type: 'accumulate', title: 'Three million steps',
      target: 3000000, startDate: start, deadline: `${year}-12-31` },
    { id: id('gl'), trackerId: T.language, field: 'minutes', type: 'accumulate', title: '260 hours of language study',
      target: 15600, startDate: start, deadline: `${year}-12-31` },
    { id: id('gl'), trackerId: T.bookfinished, field: 'pages', type: 'accumulate', mode: 'count', title: 'Read 24 books',
      target: 24, startDate: start, deadline: `${year}-12-31` },
    { id: id('gl'), trackerId: T.deepwork, field: 'hours', type: 'accumulate', title: '1,100 hours of focused work',
      target: 1100, startDate: start, deadline: `${year}-12-31` },
    { id: id('gl'), trackerId: T.expense, field: 'amount', type: 'cap', title: 'Keep spending under 37,000',
      target: 37000, startDate: start, deadline: `${year}-12-31` },
    { id: id('gl'), trackerId: T.income, field: 'amount', type: 'accumulate', title: 'Earn 46,000',
      target: 46000, startDate: start, deadline: `${year}-12-31` },
    { id: id('gl'), trackerId: T.partnertime, field: 'minutes', type: 'accumulate', title: '260 hours together',
      target: 15600, startDate: start, deadline: `${year}-12-31` },
    { id: id('gl'), trackerId: T.friendtime, field: 'minutes', type: 'frequency', title: 'See a friend every week',
      target: 1, per: 'week', startDate: start, deadline: `${year}-12-31` },
  ].map((g) => ({ ...g, status: 'active', createdAt: start }));

  return {
    version: 3,
    createdAt: start,
    demo: true,
    profile: {
      name: 'Rojin', dob: '', gender: '', location: '', units: 'metric', currency: '€',
      languages: ['German', 'Spanish'], height: 178, employment: 'Employed',
      relationship: 'In a relationship', living: 'With partner', onboarded: true,
    },
    areas,
    trackers,
    entries: entries.sort((a, b) => a.date.localeCompare(b.date)),
    goals,
  };
}
