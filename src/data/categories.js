/**
 * The eleven built-in life categories, plus the ones a person adds, and what each log form asks for.
 * Colours live in CSS as --cat-<name>-{fill,soft,mid,deep}.
 */

const rating = (key, label, low, high) => ({ key, label, type: 'rating', anchors: [low, high] });
const chips = (key, label, options, extra) => ({ key, label, type: 'chips', options, ...extra });
const text = (key, label, placeholder, extra) => ({ key, label, type: 'text', placeholder, ...extra });
const num = (key, label, unit, extra) => ({ key, label, type: 'number', unit, ...extra });
const dur = (key, label) => ({ key, label, type: 'duration' });

const when = (...records) => ({ show: (d) => records.includes(d.record) });

export const fmtDur = (min) => {
  const m = Math.round(Number(min) || 0);
  if (!m) return '0 min';
  const h = Math.floor(m / 60);
  return h ? `${h}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m} min`;
};

const join = (...parts) => parts.filter(Boolean).join(' · ');

const BUILT_IN = [
  {
    id: 'social', name: 'Social', icon: 'social', tint: 'pink', log: 'Log social time',
    fields: [
      text('person', 'Person', 'Who was it?'),
      chips('relationship', 'Relationship', ['Friend', 'Family', 'Partner', 'Dating', 'Colleague', 'Professional', 'Other']),
      chips('interaction', 'Interaction', ['In person', 'Call', 'Video call', 'Message', 'Dinner', 'Activity', 'Date', 'Event', 'Trip']),
      dur('minutes', 'Time together'),
      text('location', 'Location', 'Where were you?'),
      rating('quality', 'Quality of the time', 'Draining', 'Energising'),
    ],
    title: (d) => d.person ? `Time with ${d.person}` : d.interaction || 'Social time',
    detail: (d) => join(d.interaction, d.location),
    value: (d) => d.minutes ? fmtDur(d.minutes) : '',
    metrics: [['Hours', 'minutes', 'hours'], ['Moments', null, 'count'], ['Quality', 'quality', 'avg']],
    group: 'relationship',
  },
  {
    id: 'podcast', name: 'Podcast', icon: 'podcast', tint: 'peach', log: 'Log a podcast',
    fields: [
      text('show', 'Episode or show title', 'What did you listen to?'),
      text('host', 'Host', 'Who hosts it?'),
      chips('genre', 'Genre', ['News', 'Tech', 'Business', 'Science', 'Self-growth', 'Comedy', 'Other']),
      num('episodes', 'Episodes'),
      num('completion', 'Completion', '%'),
      dur('minutes', 'Listening time'),
      rating('rating', 'Your rating', 'Skip it', 'Loved it'),
    ],
    title: (d) => d.show || 'Podcast',
    detail: (d) => join(d.host, d.genre),
    value: (d) => d.minutes ? fmtDur(d.minutes) : '',
    metrics: [['Hours', 'minutes', 'hours'], ['Episodes', 'episodes', 'sum'], ['Rating', 'rating', 'avg']],
    group: 'genre',
  },
  {
    id: 'books', name: 'Books', icon: 'books', tint: 'peach', log: 'Log reading',
    fields: [
      text('book', 'Title', 'Which book?'),
      text('author', 'Author', 'Who wrote it?'),
      chips('genre', 'Genre', ['Self-growth', 'Fiction', 'Business', 'Science', 'Biography', 'Other']),
      num('pages', 'Pages read', 'pages'),
      chips('finished', 'Book finished', ['No', 'Yes']),
      dur('minutes', 'Reading time'),
      rating('rating', 'Your rating', 'Weak', 'Excellent'),
    ],
    title: (d) => d.book || 'Reading',
    detail: (d) => join(d.author, d.finished === 'Yes' && 'Finished'),
    value: (d) => d.pages ? `${d.pages} pages` : d.minutes ? fmtDur(d.minutes) : '',
    metrics: [['Pages', 'pages', 'sum'], ['Hours', 'minutes', 'hours'], ['Rating', 'rating', 'avg']],
    group: 'genre',
  },
  {
    id: 'sleep', name: 'Sleep', icon: 'moon', tint: 'lilac', log: 'Log sleep',
    fields: [
      { key: 'bed', label: 'Bedtime', type: 'time', half: true },
      { key: 'woke', label: 'Woke up', type: 'time', half: true },
      rating('quality', 'Sleep quality', 'Poor', 'Great'),
      rating('stress', 'Stress before bed', 'Calm', 'Very stressed'),
      num('deep', 'Deep sleep', '%', { half: true }),
      num('awake', 'Awake', '%', { half: true }),
      chips('dreams', 'Dreams', ['None', 'Good', 'Bad', 'Vivid']),
    ],
    title: () => 'Sleep',
    detail: (d) => join(d.bed && d.woke && `${d.bed} – ${d.woke}`, d.quality && `quality ${d.quality}/5`),
    value: (d) => sleepMinutes(d) ? fmtDur(sleepMinutes(d)) : '',
    metrics: [['Hours', 'asleep', 'avgHours'], ['Quality', 'quality', 'avg'], ['Stress', 'stress', 'avg']],
    group: 'dreams',
  },
  {
    id: 'health', name: 'Health', icon: 'body', tint: 'mint', log: 'Log health',
    fields: [
      chips('record', 'Record', ['Weight', 'Blood pressure', 'Heart rate', 'Steps', 'Symptom', 'Medication', 'Doctor visit', 'Measurement', 'Sick day', 'Alcohol'], { required: true }),
      { key: 'weight', label: 'Weight', type: 'weight', ...when('Weight') },
      text('pressure', 'Blood pressure', '120/80', when('Blood pressure')),
      num('bpm', 'Heart rate', 'bpm', when('Heart rate')),
      num('steps', 'Steps', 'steps', when('Steps')),
      text('what', 'What was it?', 'Describe it briefly', when('Symptom', 'Medication', 'Doctor visit', 'Measurement', 'Alcohol')),
      rating('energy', 'Energy level', 'Drained', 'Energised'),
      rating('pain', 'Pain', 'None', 'Severe'),
      chips('area', 'Body area (optional)', ['Head', 'Back', 'Stomach', 'Arms', 'Legs', 'Other']),
      num('height', 'Height (optional)', 'cm'),
    ],
    title: (d) => d.record || 'Health record',
    detail: (d) => join(d.what, d.energy && `energy ${d.energy}/5`),
    value: (d, p) => d.weight && d.record === 'Weight' ? fmtWeight(d.weight, p)
      : d.steps && d.record === 'Steps' ? `${Number(d.steps).toLocaleString()} steps`
        : d.bpm && d.record === 'Heart rate' ? `${d.bpm} bpm`
          : d.record === 'Blood pressure' ? d.pressure || '' : '',
    metrics: [['Weight', 'weight', 'latest'], ['Energy', 'energy', 'avg'], ['Steps', 'steps', 'sum']],
    group: 'record',
  },
  {
    id: 'finance', name: 'Finance', icon: 'money', tint: 'sky', log: 'Log money',
    fields: [
      chips('type', 'Type', ['Expense', 'Income', 'Savings'], { required: true }),
      { key: 'amount', label: 'Amount', type: 'money' },
      chips('category', 'Category', ['Groceries', 'Rent', 'Transport', 'Eating out', 'Health', 'Fun', 'Salary', 'Other']),
      chips('account', 'Account', ['Main', 'Savings', 'Cash']),
      chips('payment', 'Payment', ['Card', 'Cash', 'Transfer']),
      chips('recurring', 'Recurring payment', ['No', 'Yes']),
    ],
    title: (d) => d.category || d.type || 'Money',
    detail: (d) => join(d.type, d.account),
    value: (d, p) => d.amount ? `${p?.currency ?? '€'}${Number(d.amount).toLocaleString()}` : '',
    metrics: [['Spending', 'spend', 'sum'], ['Income', 'income', 'sum'], ['Savings', 'saved', 'sum']],
    group: 'category',
  },
  {
    id: 'food', name: 'Food', icon: 'food', tint: 'pink', log: 'Log a meal',
    fields: [
      chips('meal', 'Meal', ['Breakfast', 'Lunch', 'Dinner', 'Snack']),
      text('what', 'What did you have?', 'Chicken salad, bread'),
      chips('where', 'Where', ['Homemade', 'Restaurant', 'Takeaway']),
      text('cuisine', 'Cuisine', 'Mediterranean'),
      num('calories', 'Calories', 'kcal', { half: true }),
      num('protein', 'Protein', 'g', { half: true }),
      num('carbs', 'Carbs', 'g', { half: true }),
      num('fat', 'Fat', 'g', { half: true }),
      num('water', 'Water', 'ml', { half: true }),
      num('veg', 'Fruit & veg', 'portions', { half: true }),
      rating('quality', 'Food quality', 'Junk', 'Very nourishing'),
    ],
    title: (d) => d.meal || (d.water ? 'Water' : 'Meal'),
    detail: (d) => join(d.what, d.where),
    value: (d) => d.calories ? `${d.calories} kcal` : d.water ? `${d.water} ml` : '',
    metrics: [['Meals', 'meal', 'countFilled'], ['Calories', 'calories', 'sum'], ['Water (ml)', 'water', 'sum']],
    group: 'meal',
  },
  {
    id: 'sport', name: 'Sport', icon: 'sport', tint: 'lilac', log: 'Log sport',
    fields: [
      chips('sport', 'Sport', ['Gym', 'Run', 'Walk', 'Swim', 'Cycling', 'Yoga', 'Other']),
      text('other', 'If other, what was it?', 'e.g. Climbing', { show: (d) => d.sport === 'Other' }),
      text('activity', 'Activity', 'Upper body strength'),
      dur('minutes', 'Duration'),
      num('distance', 'Distance', 'km', { half: true }),
      num('calories', 'Calories', 'kcal', { half: true }),
      rating('intensity', 'Intensity', 'Easy', 'All-out'),
      rating('recovery', 'Recovery', 'Exhausted', 'Fresh'),
    ],
    title: (d) => (d.sport === 'Other' ? d.other : d.sport) || 'Training',
    detail: (d) => join(d.activity, d.distance && `${d.distance} km`),
    value: (d) => d.minutes ? fmtDur(d.minutes) : '',
    metrics: [['Hours', 'minutes', 'hours'], ['Sessions', null, 'count'], ['Distance', 'distance', 'sum']],
    group: 'sport',
  },
  {
    id: 'work', name: 'Work', icon: 'job', tint: 'sky', log: 'Log work',
    fields: [
      text('project', 'Project', 'What did you work on?'),
      text('client', 'Client', 'Optional'),
      chips('workType', 'Work type', ['Deep work', 'Meeting', 'Admin', 'Application', 'Interview', 'Proposal', 'Networking']),
      chips('employment', 'Employment', ['Employment', 'Freelance']),
      dur('minutes', 'Hours'),
      chips('location', 'Location', ['Home', 'Office', 'Café']),
      { key: 'revenue', label: 'Revenue (freelance)', type: 'money' },
      rating('satisfaction', 'Satisfaction', 'Low', 'High'),
      rating('stress', 'Stress', 'Calm', 'Very stressed'),
    ],
    title: (d) => d.project || d.workType || 'Work',
    detail: (d) => join(d.workType, d.client, d.location),
    value: (d) => d.minutes ? fmtDur(d.minutes) : '',
    metrics: [['Hours', 'minutes', 'hours'], ['Satisfaction', 'satisfaction', 'avg'], ['Stress', 'stress', 'avg']],
    group: 'workType',
  },
  {
    id: 'learning', name: 'Learning', icon: 'learning', tint: 'peach', log: 'Log learning',
    fields: [
      text('subject', 'Subject', 'What are you learning?'),
      chips('kind', 'Learning type', ['Language', 'Professional', 'Academic', 'Certification', 'Personal', 'Skill']),
      chips('source', 'Source', ['Book', 'Course', 'Video', 'Podcast', 'Class', 'Practice', 'Other']),
      dur('minutes', 'Learning time'),
      num('lessons', 'Lessons', '', { half: true }),
      num('pages', 'Pages studied', '', { half: true }),
      num('progress', 'Progress', '%'),
      rating('confidence', 'Knowledge confidence', 'Lost', 'Could teach it'),
    ],
    title: (d) => d.subject || 'Learning',
    detail: (d) => join(d.kind, d.source),
    value: (d) => d.minutes ? fmtDur(d.minutes) : '',
    metrics: [['Hours', 'minutes', 'hours'], ['Lessons', 'lessons', 'sum'], ['Confidence', 'confidence', 'avg']],
    group: 'kind',
  },
  {
    id: 'home', name: 'Home & Personal', short: 'Home', icon: 'home', tint: 'peach', log: 'Log home',
    fields: [
      chips('activity', 'Activity', ['Cooking', 'Cleaning', 'Laundry', 'Groceries', 'Gardening', 'Dog care', 'Dishes', 'Getting ready', 'Shower', 'Hair', 'Custom']),
      text('custom', 'If custom, name it', 'e.g. Fix the shelf', { show: (d) => d.activity === 'Custom' }),
      dur('minutes', 'Duration'),
      text('also', 'Also doing at the same time', 'Podcast, music…'),
    ],
    title: (d) => (d.activity === 'Custom' ? d.custom : d.activity) || 'At home',
    detail: (d) => d.also ? `Also: ${d.also}` : '',
    value: (d) => d.minutes ? fmtDur(d.minutes) : '',
    metrics: [['Hours', 'minutes', 'hours'], ['Times', null, 'count']],
    group: 'activity',
  },
];

/* -------------------------------------------- categories people add */

/** Colours a new category can take, each with the page tint that suits it. */
export const COLOURS = {
  social: 'pink', food: 'pink', berry: 'pink', books: 'peach', podcast: 'peach', home: 'peach', learning: 'peach',
  health: 'mint', teal: 'mint', finance: 'sky', work: 'sky', slate: 'sky', sleep: 'lilac', sport: 'lilac',
};

const capital = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

function custom(record) {
  const { id, name, unit = '', types = [], icon = 'sparkle', color = 'slate', archived } = record;
  return {
    id, name, icon, color, unit, record, custom: true, archived: Boolean(archived),
    tint: COLOURS[color] ?? 'sky', log: `Log ${name.toLowerCase()}`,
    fields: [
      text('what', 'What did you do?', 'A few words'),
      ...(types.length ? [chips('type', 'Type', types)] : []),
      dur('minutes', 'Time spent'),
      num('count', unit ? capital(unit) : 'How many', unit),
      rating('rating', 'How did it go?', 'Rough', 'Great'),
    ],
    title: (d) => d.what || d.type || name,
    detail: (d) => join(d.type, d.count && `${d.count} ${unit}`.trim()),
    value: (d) => (d.minutes ? fmtDur(d.minutes) : d.count ? `${d.count} ${unit}`.trim() : ''),
    metrics: [['Hours', 'minutes', 'hours'], ['Sessions', null, 'count'], [unit ? capital(unit) : 'Count', 'count', 'sum'], ['Rating', 'rating', 'avg']],
    group: types.length ? 'type' : 'what',
  };
}

/** Categories offered in lists. `CAT` also knows removed ones, so old entries keep their name and colour. */
export const CATEGORIES = [...BUILT_IN];
export const CAT = Object.fromEntries(BUILT_IN.map((c) => [c.id, c]));

export function registerCategories(records = [], usedIds = []) {
  Object.keys(CAT).forEach((id) => { if (CAT[id].custom) delete CAT[id]; });
  CATEGORIES.length = BUILT_IN.length;
  records.forEach((r) => {
    if (CAT[r.id]) return;
    CAT[r.id] = custom(r);
    if (!r.archived && !r.deletedAt) CATEGORIES.push(CAT[r.id]);
  });
  // An entry whose category has not arrived from another device yet must still display.
  usedIds.forEach((id) => { if (id && !CAT[id]) CAT[id] = custom({ id, name: 'Other', archived: true }); });
}

/** The categories this person tracks. */
export const tracked = (profile) => CATEGORIES.filter((c) => c.custom || profile.categories.includes(c.id));

export function fmtWeight(kg, profile) {
  const v = Number(kg);
  if (!v) return '';
  return profile?.weightUnit === 'lb' ? `${(v * 2.20462).toFixed(1)} lb` : `${Math.round(v * 10) / 10} kg`;
}

/** Minutes asleep: an imported figure wins, otherwise bedtime → wake-up. */
export function sleepMinutes(d) {
  if (d.asleep) return Number(d.asleep);
  if (!d.bed || !d.woke) return 0;
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const span = (toMin(d.woke) - toMin(d.bed) + 1440) % 1440;
  return Math.round(span * (1 - (Number(d.awake) || 0) / 100));
}
