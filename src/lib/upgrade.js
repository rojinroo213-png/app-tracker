/**
 * Carries data from the old tracker-based app into the new categories.
 *
 * Nothing is thrown away: every old value is written into the entry's summary,
 * the ones with a matching form field are also filled in so charts see them,
 * and the untouched originals are kept under `legacy`.
 * Ids are derived from the old ones, so upgrading twice never duplicates.
 */

const AREA_CATEGORY = {
  health: 'health', mind: 'health', relationships: 'social', social: 'social', family: 'social', travel: 'social',
  work: 'work', career: 'work', money: 'finance', learning: 'learning', hobbies: 'learning', growth: 'learning',
  lifestyle: 'home', home: 'home', digital: 'home', habits: 'home',
};

const num = (v) => (v === '' || v == null ? undefined : Number(v));
const minutesFromHours = (v) => (num(v) === undefined ? undefined : Math.round(Number(v) * 60));
/** Old ratings were out of 5 or out of 10; new ones are out of 5. */
const five = (v, max = 5) => (Number(v) ? Math.max(1, Math.round((Number(v) / max) * 5)) : undefined);
const oneOf = (v, options, fallback) => (options.includes(v) ? v : v ? fallback : undefined);

const SPORTS = { Running: 'Run', Gym: 'Gym', Cycling: 'Cycling', Swimming: 'Swim', Walking: 'Walk', Yoga: 'Yoga' };
const contact = (how) => ({ Call: 'Call', Visit: 'In person', Message: 'Message', Meal: 'Dinner', 'Video call': 'Video call' }[how] ?? (how ? 'Activity' : undefined));

/** template id → [category, old values → new form data] */
const TEMPLATES = {
  weight: ['health', (v) => ({ record: 'Weight', weight: num(v.value) })],
  height: ['health', (v) => ({ record: 'Measurement', height: num(v.value) })],
  measurements: ['health', () => ({ record: 'Measurement' })],
  bodyfat: ['health', () => ({ record: 'Measurement' })],
  bodyfeeling: ['health', (v) => ({ record: 'Measurement', body: five(v.value) })],
  exercise: ['sport', (v) => ({
    sport: SPORTS[v.type] ?? (v.type ? 'Other' : undefined), other: SPORTS[v.type] ? undefined : v.type,
    minutes: num(v.minutes), distance: num(v.distanceKm), intensity: five(v.intensity),
  })],
  steps: ['health', (v) => ({ record: 'Steps', steps: num(v.value) })],
  sleep: ['sleep', (v) => ({ asleep: minutesFromHours(v.hours), quality: five(v.quality), bed: v.bedtime || undefined })],
  water: ['food', (v) => ({ water: num(v.litres) === undefined ? undefined : Math.round(Number(v.litres) * 1000) })],
  meals: ['food', (v) => ({ meal: v.meal, what: v.what, quality: five(v.quality) })],
  alcohol: ['health', (v) => ({ record: 'Alcohol', what: v.units ? `${v.units} units` : undefined })],
  caffeine: ['food', () => ({})],
  medication: ['health', (v) => ({ record: 'Medication', what: v.name })],
  symptoms: ['health', (v) => ({ record: 'Symptom', what: v.what, pain: five(v.severity) })],
  illness: ['health', (v) => ({ record: v.state === 'Ill' ? 'Sick day' : 'Measurement' })],
  appointment: ['health', (v) => ({ record: 'Doctor visit', what: v.type })],
  checkup: ['health', () => ({ record: 'Doctor visit', what: 'Annual check-up' })],
  mood: ['health', (v) => ({ record: 'Measurement', mood: five(v.value) })],
  stress: ['health', (v) => ({ record: 'Measurement', stress: five(v.value) })],
  energy: ['health', (v) => ({ record: 'Measurement', energy: five(v.value) })],
  anxiety: ['health', (v) => ({ record: 'Measurement', anxiety: five(v.value) })],
  meditation: ['health', (v) => ({ record: 'Measurement', minutes: num(v.minutes) })],
  therapy: ['health', (v) => ({ record: 'Doctor visit', what: 'Therapy', minutes: num(v.minutes) })],
  partnertime: ['social', (v) => ({ relationship: 'Partner', minutes: num(v.minutes), quality: five(v.connection) })],
  dates: ['social', (v) => ({ relationship: 'Partner', interaction: 'Date', minutes: num(v.minutes), quality: five(v.quality) })],
  dating: ['social', (v) => ({ relationship: 'Dating', interaction: 'Date', person: v.who, quality: five(v.quality) })],
  relcheckin: ['social', (v) => ({ relationship: 'Partner', quality: five(v.value) })],
  friendtime: ['social', (v) => ({
    relationship: 'Friend', person: v.who, minutes: num(v.minutes), quality: five(v.quality),
    interaction: { Meal: 'Dinner', Call: 'Call', Party: 'Event' }[v.what] ?? (v.what ? 'Activity' : undefined),
  })],
  socialevent: ['social', (v) => ({ interaction: 'Event', quality: five(v.quality) })],
  familycontact: ['social', (v) => ({ relationship: 'Family', person: v.who, interaction: contact(v.how), minutes: num(v.minutes), quality: five(v.quality) })],
  familyvisit: ['social', (v) => ({ relationship: 'Family', person: v.who, interaction: 'In person', quality: five(v.quality) })],
  deepwork: ['work', (v) => ({ workType: 'Deep work', minutes: minutesFromHours(v.hours), project: v.on })],
  worksat: ['work', (v) => ({ satisfaction: five(v.value) })],
  application: ['work', (v) => ({ workType: 'Application', client: v.company, project: v.role })],
  interview: ['work', (v) => ({ workType: 'Interview', client: v.company })],
  overtime: ['work', (v) => ({ minutes: minutesFromHours(v.hours) })],
  project: ['work', (v) => ({ project: v.project, minutes: num(v.minutes) })],
  networking: ['work', () => ({ workType: 'Networking' })],
  skillpractice: ['learning', (v) => ({ kind: 'Skill', subject: v.skill, minutes: num(v.minutes) })],
  language: ['learning', (v) => ({ kind: 'Language', subject: v.language, minutes: num(v.minutes) })],
  course: ['learning', (v) => ({ subject: v.course, source: 'Course', minutes: num(v.minutes), progress: num(v.percent) })],
  practice: ['learning', (v) => ({ subject: v.what, source: 'Practice', minutes: num(v.minutes) })],
  creating: ['learning', (v) => ({ subject: v.what, source: 'Practice' })],
  bookfinished: ['books', (v) => ({ book: v.title, author: v.author, pages: num(v.pages), finished: 'Yes', rating: five(v.rating) })],
  readingtime: ['books', (v) => ({ book: v.what, minutes: num(v.minutes) })],
  expense: ['finance', (v) => ({ type: 'Expense', amount: num(v.amount), category: v.category })],
  income: ['finance', (v) => ({ type: 'Income', amount: num(v.amount), category: v.category })],
  // Balances are not transactions, so they stay out of the spending and savings sums.
  savings: ['finance', (v) => ({ balance: num(v.value) })],
  debt: ['finance', (v) => ({ balance: num(v.value) })],
  investment: ['finance', (v) => ({ balance: num(v.value) })],
  chores: ['home', (v) => ({
    activity: oneOf(v.what, ['Cooking', 'Cleaning', 'Laundry'], 'Custom'),
    custom: ['Cooking', 'Cleaning', 'Laundry'].includes(v.what) ? undefined : v.what, minutes: num(v.minutes),
  })],
  cooking: ['home', () => ({ activity: 'Cooking' })],
  leisure: ['home', (v) => ({ activity: 'Custom', custom: v.what || 'Free time', minutes: num(v.minutes) })],
};

/** Trackers that were really a daily tick, so they return as check-ins. */
const HABITS = new Set(['habit', 'morningroutine', 'streakhabit']);
/** Reflections belong in the journal. */
const JOURNAL = new Set(['journal', 'gratitude']);

const guessCategory = (t) => {
  const name = `${t.name} ${t.subArea}`.toLowerCase();
  if (/podcast/.test(name)) return 'podcast';
  if (/book|reading/.test(name)) return 'books';
  if (/sleep/.test(name)) return 'sleep';
  if (/meal|food|water|nutrition|calorie/.test(name)) return 'food';
  if (/sport|exercise|run|gym|walk|movement|workout/.test(name)) return 'sport';
  return AREA_CATEGORY[t.areaId] ?? 'home';
};

const categoryFor = (t) => TEMPLATES[t.templateId]?.[0] ?? guessCategory(t);

const clean = (data) => Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined && v !== '' && v !== null));

/** Every old value in words. */
function describe(tracker, values, currency) {
  return (tracker.fields ?? []).map((f) => {
    const v = values?.[f.key];
    if (v === '' || v == null || v === false || (f.type === 'rating' && !Number(v))) return null;
    switch (f.type) {
      case 'mass': return `${v} kg`;
      case 'amount': return `${currency}${v}`;
      case 'duration': return `${v} min`;
      case 'hoursMinutes': { const m = Math.round(Number(v) * 60); return `${Math.floor(m / 60)}h ${m % 60}m`; }
      case 'distance': return `${v} km`;
      case 'rating': return `${f.label} ${v}/${f.max ?? 5}`;
      case 'boolean': return f.label;
      case 'number':
      case 'count': return `${v} ${f.unit || f.label.toLowerCase()}`;
      default: return Array.isArray(v) ? v.join(', ') : String(v);
    }
  }).filter(Boolean).join(' · ');
}

/** Fallback for trackers the person made themselves. */
function byType(tracker, values, cat) {
  const data = {};
  (tracker.fields ?? []).forEach((f) => {
    const v = values?.[f.key];
    if (v === '' || v == null) return;
    if (f.type === 'mass') { data.weight = Number(v); data.record = 'Weight'; }
    else if (f.type === 'amount') data.amount = Number(v);
    else if (f.type === 'duration') data.minutes = Number(v);
    else if (f.type === 'hoursMinutes') data[cat === 'sleep' ? 'asleep' : 'minutes'] = minutesFromHours(v);
    else if (f.type === 'distance') data.distance = Number(v);
  });
  if (cat === 'finance') data.type = /income|salary|earn/i.test(tracker.name) ? 'Income' : /saving/i.test(tracker.name) ? 'Savings' : 'Expense';
  if (cat === 'health' && !data.record) data.record = 'Measurement';
  return data;
}

const localTime = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** Which form field the old goal was measuring. */
const GOAL_KEYS = {
  weight: 'weight', sleep: 'asleep', steps: 'steps', exercise: 'minutes', language: 'minutes', deepwork: 'minutes',
  readingtime: 'minutes', meditation: 'minutes', water: 'water', savings: 'balance', debt: 'balance', investment: 'balance',
  mood: 'mood', energy: 'energy', stress: 'stress', anxiety: 'anxiety', worksat: 'satisfaction', expense: 'amount', income: 'amount',
};

function convertGoal(g, t, currency) {
  const templateId = t?.templateId;
  const field = t?.fields?.find((f) => f.key === (g.field || t.primary));
  let key = GOAL_KEYS[templateId];
  if (!key && field) key = { mass: 'weight', duration: 'minutes', hoursMinutes: 'minutes', distance: 'distance', amount: 'amount' }[field.type];
  let target = Number(g.target) || 1;
  let unit = g.unit || '';
  let scale = 1;
  if (key === 'asleep') { unit = 'hours'; scale = 60; }
  else if (key === 'minutes') {
    unit = 'hours'; scale = 60;
    // Old targets were in the field's own unit: minutes unless the field stored hours.
    if (field?.type !== 'hoursMinutes' && g.type !== 'frequency') target = Math.round((target / 60) * 10) / 10;
  } else if (key === 'weight') unit = 'kg';
  else if (key === 'balance' || key === 'amount') unit = currency;
  else if (key === 'steps') unit = 'steps';
  else if (key === 'water') { unit = 'ml'; target *= 1000; }

  const counted = g.type === 'frequency' || g.mode === 'count' || t?.aggregate === 'count';
  const type = g.type === 'frequency' ? 'times' : g.type === 'cap' ? 'under' : g.type === 'maintain' ? 'maintain'
    : g.type === 'reach' ? 'reach' : 'total';
  if (counted) { key = undefined; scale = 1; unit = templateId === 'bookfinished' ? 'books' : 'times'; target = Number(g.target) || 1; }

  return {
    id: `m_${g.id}`, title: g.title || g.name || t?.name || 'Goal', cat: t ? categoryFor(t) : 'home',
    type, target, unit, key, scale, initial: 0,
    frame: g.type === 'frequency' ? (g.per === 'month' ? 'month' : 'week') : 'long',
    baseline: Number(g.baseline) || undefined,
    start: g.startDate || g.createdAt || '', end: g.deadline || '',
    done: g.status === 'completed' || undefined,
    createdAt: g.createdAt, updatedAt: g.updatedAt ?? g.createdAt,
    deletedAt: g.deletedAt ?? (g.status === 'archived' ? new Date().toISOString() : undefined),
  };
}

const isSample = (r) => String(r.id).includes('_demo');

export function fromV3(old, state) {
  const trackers = Object.fromEntries((old.trackers ?? []).map((t) => [t.id, t]));
  const p = old.profile ?? {};
  state.profile = {
    ...state.profile,
    name: p.name ?? '', city: p.location ?? '', currency: p.currency || '€', weekStartsOn: p.weekStartsOn ?? 1,
    weightUnit: p.units === 'imperial' ? 'lb' : 'kg', theme: p.themeMode === 'dark' ? 'dark' : 'light',
    onboarded: Boolean(p.onboarded),
  };
  state.profileUpdatedAt = old.profileUpdatedAt ?? '';
  state.createdAt = old.createdAt ?? state.createdAt;

  const entries = (old.entries ?? []).filter((e) => !e.none && trackers[e.trackerId] && !isSample(e));
  const habits = new Map();

  entries.forEach((e) => {
    const t = trackers[e.trackerId];
    const values = e.values ?? {};
    const date = e.date;
    const time = localTime(e.loggedAt);
    const stamps = { createdAt: e.loggedAt, updatedAt: e.updatedAt ?? e.loggedAt, deletedAt: e.deletedAt };

    if (JOURNAL.has(t.templateId)) {
      const text = values.entry || values.what || e.note || '';
      if (!text) return;
      const mood = ['', 'Low', 'Low', 'Okay', 'Good', 'Great'][five(values.day, 5) ?? 0];
      state.notes.push({ id: `m_${e.id}`, text, mood, tags: t.name, date, time, ...stamps });
      return;
    }

    if (HABITS.has(t.templateId)) {
      const title = values.what || t.name;
      const checkinId = `m_${t.id}_${title}`;
      if (!habits.has(checkinId)) habits.set(checkinId, { id: checkinId, title, cat: 'home', createdAt: e.loggedAt, updatedAt: e.loggedAt });
      if (!e.deletedAt && (values.done || !t.fields?.some((f) => f.type === 'boolean'))) {
        state.checks.push({ id: `${checkinId}_${date}`, checkinId, date, done: true, ...stamps });
      }
    }

    const cat = categoryFor(t);
    const data = clean(TEMPLATES[t.templateId] ? TEMPLATES[t.templateId][1](values) : byType(t, values, cat));
    state.logs.push({
      id: `m_${e.id}`, cat, date, time, title: t.name, summary: describe(t, values, state.profile.currency),
      data, note: e.note ?? '', ...stamps,
    });
  });

  state.checkins = [...habits.values()];
  state.goals = (old.goals ?? []).filter((g) => !isSample(g)).map((g) => convertGoal(g, trackers[g.trackerId], state.profile.currency));
  state.legacy = { trackers: old.trackers, entries: old.entries, goals: old.goals, areas: old.areas, profile: old.profile };
  return state;
}
