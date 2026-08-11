/**
 * THE TRACKER TAXONOMY MATRIX
 *
 * Life area · sub-area · tracker · data type · frequency · kind · goal-able · source.
 * Written as data rather than a document so it is simultaneously the UX artifact and
 * the catalogue the app actually builds trackers from. Profile → Tracker catalogue
 * renders it as the matrix table.
 *
 * A template is not a tracker. Picking one *creates* a tracker owned by the user,
 * which they can then rename, re-time and attach a goal to — or not.
 */

/* ------------------------------------------------------------ vocabularies */

/** What sort of thing is being recorded. The four core kinds. */
export const KINDS = {
  state: { label: 'State', blurb: 'What is true right now', icon: 'state' },
  measurement: { label: 'Measurement', blurb: 'A value you had', icon: 'chart' },
  activity: { label: 'Activity', blurb: 'Something you did', icon: 'sport' },
  event: { label: 'Event', blurb: 'Something that happened once', icon: 'star' },
};

export const FREQUENCIES = {
  manyPerDay: { label: 'Several times a day', blurb: 'Log it each time — counts add up through the day', order: 1, multiple: true },
  daily: { label: 'Once a day', blurb: 'One entry per day', order: 2 },
  custom: { label: 'Certain days', blurb: 'Only on the days you choose', order: 3 },
  weekly: { label: 'Weekly', blurb: 'Once a week', order: 4 },
  monthly: { label: 'Monthly', blurb: 'Once a month', order: 5 },
  quarterly: { label: 'Quarterly', blurb: 'Every three months', order: 6 },
  yearly: { label: 'Yearly', blurb: 'Once a year', order: 7 },
  event: { label: 'Whenever it happens', blurb: 'No schedule — log it whenever it occurs', order: 8, multiple: true },
  once: { label: 'One-time', blurb: 'Recorded once, changed rarely', order: 9 },
};

/** Frequencies that accept more than one entry in the same day. */
export const allowsMultiple = (frequency) => Boolean(FREQUENCIES[frequency]?.multiple);

/** Why the tracker exists. This changes the experience, not just the copy. */
export const PURPOSES = {
  observe: { label: 'Just observe', blurb: 'I only want to know', wantsGoal: false },
  habit: { label: 'Build a habit', blurb: 'I want to do it consistently', wantsGoal: true },
  goal: { label: 'Reach a goal', blurb: 'I am aiming at a number', wantsGoal: true },
  maintain: { label: 'Maintain something', blurb: 'I want to hold this where it is', wantsGoal: true },
  understand: { label: 'Understand a pattern', blurb: 'I want to see what it connects to', wantsGoal: false },
  record: { label: 'Record what happens', blurb: 'A history worth keeping', wantsGoal: false },
};

export const FIELD_TYPES = {
  number: { label: 'Number' },
  mass: { label: 'Weight (kg and g)' },
  hoursMinutes: { label: 'Hours and minutes' },
  duration: { label: 'Duration' },
  rating: { label: 'Rating' },
  boolean: { label: 'Yes / no' },
  count: { label: 'Count' },
  amount: { label: 'Amount of money' },
  distance: { label: 'Distance' },
  category: { label: 'One of a list' },
  multi: { label: 'Several from a list' },
  text: { label: 'Text' },
  time: { label: 'Time of day' },
};

/* ------------------------------------------------------------ field makers */

const num = (key, label, unit, extra = {}) => ({ key, label, type: 'number', unit, ...extra });
const mass = (key, label) => ({ key, label, type: 'mass', unit: 'kg' });
const hm = (key, label) => ({ key, label, type: 'hoursMinutes', unit: 'h' });
const dur = (key = 'minutes', label = 'Duration') => ({ key, label, type: 'duration', unit: 'min' });
/**
 * Every rating carries `anchors` — one label per point. A bare "4 out of 5" does not
 * say what was being judged or which end is good, and a scale nobody can interpret
 * produces data nobody can interpret.
 */
const rate = (key, label, anchors, question) => ({ key, label, type: 'rating', max: anchors.length, anchors, question });
const bool = (key, label) => ({ key, label, type: 'boolean' });
const count = (key, label) => ({ key, label, type: 'count' });
const cash = (key = 'amount', label = 'Amount') => ({ key, label, type: 'amount' });
const dist = (key = 'distanceKm', label = 'Distance') => ({ key, label, type: 'distance', unit: 'km' });
/** `allowOther` turns the last option into a free-text entry that is then remembered. */
const cat = (key, label, options, allowOther = false) => ({ key, label, type: 'category', options, allowOther });
const text = (key, label) => ({ key, label, type: 'text' });
const clock = (key, label) => ({ key, label, type: 'time' });

/* Reusable five-point scales, so the same idea reads the same way everywhere. */
const S = {
  quality: ['Bad', 'Poor', 'Okay', 'Good', 'Excellent'],
  intensity: ['Very easy', 'Easy', 'Moderate', 'Hard', 'All-out'],
  body: ['Aching and heavy', 'Sluggish', 'Neutral', 'Comfortable', 'Strong and light'],
  mood: ['Very low', 'Low', 'Even', 'Good', 'Very good'],
  energy: ['Exhausted', 'Tired', 'Okay', 'Energetic', 'Full of it'],
  stress: ['None', 'Mild', 'Noticeable', 'High', 'Overwhelming'],
  anxiety: ['None', 'Slight', 'Noticeable', 'High', 'Severe'],
  connection: ['Distant', 'A bit off', 'Fine', 'Close', 'Very close'],
  severity: ['Barely there', 'Mild', 'Moderate', 'Bad', 'Severe'],
  healthy: ['Junk', 'Poor', 'Okay', 'Good', 'Very good'],
  stars: ['Disliked it', 'It was fine', 'Good', 'Really good', 'Loved it'],
  aligned: ['Not at all', 'Rarely', 'Sometimes', 'Mostly', 'Fully'],
  ten: ['Terrible', 'Very poor', 'Poor', 'Below par', 'Mixed', 'Fair', 'Good', 'Very good', 'Great', 'Perfect'],
};

/* ---------------------------------------------------------------- catalogue */

/**
 * `aggregate` is how a series of entries becomes one number for a period:
 *   latest — the most recent value wins (weight, a state)
 *   sum    — added up (minutes, money, distance)
 *   avg    — averaged (ratings, sleep hours)
 *   count  — how many times it was logged (events, habits)
 */
export const TEMPLATES = [
  /* ---------------------------------------------------------- Body & Health */
  { id: 'weight', areaId: 'health', subArea: 'Body', name: 'Weight', kind: 'measurement', frequency: 'daily', purpose: 'observe',
    fields: [mass('value', 'Weight')], primary: 'value', aggregate: 'latest', goals: ['reach', 'maintain'], source: 'manual', popular: true },
  { id: 'height', areaId: 'health', subArea: 'Body', name: 'Height', kind: 'measurement', frequency: 'once', purpose: 'observe',
    fields: [num('value', 'Height', 'cm')], primary: 'value', aggregate: 'latest', goals: [], source: 'manual' },
  { id: 'measurements', areaId: 'health', subArea: 'Body', name: 'Body measurements', kind: 'measurement', frequency: 'monthly', purpose: 'observe',
    fields: [num('waist', 'Waist', 'cm', { step: 0.5 }), num('chest', 'Chest', 'cm', { step: 0.5 }), num('hips', 'Hips', 'cm', { step: 0.5 })],
    primary: 'waist', aggregate: 'latest', goals: ['reach'], source: 'manual' },
  { id: 'bodyfat', areaId: 'health', subArea: 'Body', name: 'Body composition', kind: 'measurement', frequency: 'weekly', purpose: 'observe',
    fields: [num('fat', 'Body fat', '%', { step: 0.1 }), mass('muscle', 'Muscle mass')], primary: 'fat', aggregate: 'latest', goals: ['reach'], source: 'manual' },
  { id: 'bodyfeeling', areaId: 'health', subArea: 'Body', name: 'How your body feels', kind: 'measurement', frequency: 'daily', purpose: 'understand',
    fields: [rate('value', 'Body feeling', S.body, 'Physically, how did your body feel today?')],
    primary: 'value', aggregate: 'avg', goals: ['maintain'], source: 'manual' },

  { id: 'exercise', areaId: 'health', subArea: 'Movement', name: 'Exercise', kind: 'activity', frequency: 'event', purpose: 'habit',
    fields: [cat('type', 'Type', ['Running', 'Gym', 'Cycling', 'Swimming', 'Football', 'Yoga', 'Walking', 'Climbing', 'Pilates', 'Dancing', 'Other'], true),
      dur(), dist(), rate('intensity', 'Intensity', S.intensity, 'How hard did it feel while you were doing it?')],
    primary: 'minutes', aggregate: 'sum', goals: ['accumulate', 'frequency'], source: 'manual', popular: true },
  { id: 'steps', areaId: 'health', subArea: 'Movement', name: 'Steps', kind: 'measurement', frequency: 'daily', purpose: 'observe',
    fields: [count('value', 'Steps')], primary: 'value', aggregate: 'sum', goals: ['accumulate', 'maintain'], source: 'wearable', popular: true },

  { id: 'sleep', areaId: 'health', subArea: 'Sleep', name: 'Sleep', kind: 'measurement', frequency: 'daily', purpose: 'understand',
    fields: [hm('hours', 'Time asleep'), rate('quality', 'Sleep quality', S.quality, 'How rested did you feel when you woke up?'), clock('bedtime', 'Went to bed at')],
    primary: 'hours', aggregate: 'avg', goals: ['maintain'], source: 'manual', popular: true },

  { id: 'water', areaId: 'health', subArea: 'Nutrition', name: 'Water', kind: 'measurement', frequency: 'manyPerDay', purpose: 'habit',
    fields: [num('litres', 'Amount', 'l', { step: 0.1 })], primary: 'litres', aggregate: 'sum', goals: ['maintain'], source: 'manual' },
  { id: 'meals', areaId: 'health', subArea: 'Nutrition', name: 'Meals', kind: 'activity', frequency: 'manyPerDay', purpose: 'record',
    fields: [cat('meal', 'Meal', ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Other'], true), text('what', 'What you ate'),
      rate('quality', 'How well you ate', S.healthy, 'How good for you was this meal?')],
    primary: 'quality', aggregate: 'avg', goals: [], source: 'manual' },
  { id: 'alcohol', areaId: 'health', subArea: 'Nutrition', name: 'Alcohol', kind: 'measurement', frequency: 'daily', purpose: 'understand',
    fields: [count('units', 'Units')], primary: 'units', aggregate: 'sum', goals: ['cap'], source: 'manual' },
  { id: 'caffeine', areaId: 'health', subArea: 'Nutrition', name: 'Caffeine', kind: 'measurement', frequency: 'manyPerDay', purpose: 'understand',
    fields: [count('cups', 'Cups')], primary: 'cups', aggregate: 'sum', goals: ['cap'], source: 'manual' },

  { id: 'medication', areaId: 'health', subArea: 'Medication', name: 'Medication taken', kind: 'activity', frequency: 'daily', purpose: 'habit',
    fields: [bool('taken', 'Taken'), text('name', 'Which')], primary: 'taken', aggregate: 'count', goals: ['frequency'], source: 'manual' },
  { id: 'symptoms', areaId: 'health', subArea: 'Health', name: 'Symptoms', kind: 'event', frequency: 'event', purpose: 'record',
    fields: [text('what', 'Symptom'), rate('severity', 'Severity', S.severity, 'How bad was it at its worst?')],
    primary: 'severity', aggregate: 'avg', goals: [], source: 'manual' },
  { id: 'illness', areaId: 'health', subArea: 'Health', name: 'Feeling ill', kind: 'state', frequency: 'daily', purpose: 'record',
    fields: [cat('state', 'How you are', ['Well', 'Slightly off', 'Ill', 'Recovering'])], primary: 'state', aggregate: 'latest', goals: [], source: 'manual' },
  { id: 'appointment', areaId: 'health', subArea: 'Health', name: 'Medical appointment', kind: 'event', frequency: 'event', purpose: 'record',
    fields: [cat('type', 'Type', ['GP', 'Dentist', 'Specialist', 'Therapy', 'Test', 'Other'], true), text('notes', 'Notes')],
    primary: 'type', aggregate: 'count', goals: [], source: 'manual' },
  { id: 'checkup', areaId: 'health', subArea: 'Health', name: 'Annual check-up', kind: 'event', frequency: 'yearly', purpose: 'record',
    fields: [bool('done', 'Done'), text('notes', 'Notes')], primary: 'done', aggregate: 'count', goals: [], source: 'manual' },

  /* ------------------------------------------------------ Mind & Wellbeing */
  { id: 'mood', areaId: 'mind', subArea: 'Mood', name: 'Mood', kind: 'measurement', frequency: 'daily', purpose: 'understand',
    fields: [rate('value', 'Mood', S.mood, 'Overall, how did you feel today?'), text('why', 'Anything behind it')],
    primary: 'value', aggregate: 'avg', goals: ['maintain'], source: 'manual', popular: true },
  { id: 'stress', areaId: 'mind', subArea: 'Stress', name: 'Stress', kind: 'measurement', frequency: 'daily', purpose: 'understand',
    fields: [rate('value', 'Stress', S.stress, 'How much pressure did you feel under today?')],
    primary: 'value', aggregate: 'avg', goals: ['maintain'], source: 'manual' },
  { id: 'energy', areaId: 'mind', subArea: 'Energy', name: 'Energy', kind: 'measurement', frequency: 'daily', purpose: 'understand',
    fields: [rate('value', 'Energy', S.energy, 'How much did you have in the tank today?')],
    primary: 'value', aggregate: 'avg', goals: ['maintain'], source: 'manual', popular: true },
  { id: 'anxiety', areaId: 'mind', subArea: 'Mental wellbeing', name: 'Anxiety', kind: 'measurement', frequency: 'daily', purpose: 'understand',
    fields: [rate('value', 'Anxiety', S.anxiety, 'How anxious did you feel today?')],
    primary: 'value', aggregate: 'avg', goals: ['maintain'], source: 'manual' },
  { id: 'meditation', areaId: 'mind', subArea: 'Mental wellbeing', name: 'Meditation', kind: 'activity', frequency: 'daily', purpose: 'habit',
    fields: [dur()], primary: 'minutes', aggregate: 'sum', goals: ['frequency', 'accumulate'], source: 'manual' },
  { id: 'therapy', areaId: 'mind', subArea: 'Mental wellbeing', name: 'Therapy session', kind: 'event', frequency: 'event', purpose: 'record',
    fields: [dur(), text('notes', 'Notes')], primary: 'minutes', aggregate: 'count', goals: [], source: 'manual' },

  /* ---------------------------------------------------------- Relationships */
  { id: 'relstatus', areaId: 'relationships', subArea: 'Status', name: 'Relationship status', kind: 'state', frequency: 'once', purpose: 'record',
    fields: [cat('status', 'Status', ['Single', 'Dating', 'In a relationship', 'Engaged', 'Married', 'It is complicated', 'Other'], true)],
    primary: 'status', aggregate: 'latest', goals: [], source: 'manual' },
  { id: 'partnertime', areaId: 'relationships', subArea: 'Partner', name: 'Time with partner', kind: 'activity', frequency: 'daily', purpose: 'observe',
    fields: [dur(), rate('connection', 'Connection', S.connection, 'How close did the two of you feel today?'), bool('friction', 'Any friction'), text('note', 'Note')],
    primary: 'minutes', aggregate: 'sum', goals: ['accumulate'], source: 'manual', popular: true },
  { id: 'dates', areaId: 'relationships', subArea: 'Partner', name: 'Proper date', kind: 'event', frequency: 'event', purpose: 'habit',
    fields: [text('what', 'What you did'), dur(), rate('quality', 'How it was', S.quality, 'How was the time together?')],
    primary: 'quality', aggregate: 'count', goals: ['frequency'], source: 'manual' },
  { id: 'dating', areaId: 'relationships', subArea: 'Dating', name: 'Date with someone new', kind: 'event', frequency: 'event', purpose: 'record',
    fields: [text('who', 'Who'), rate('quality', 'How it went', S.quality, 'How did the date go?'), bool('again', 'Seeing them again')],
    primary: 'quality', aggregate: 'count', goals: [], source: 'manual' },
  { id: 'relcheckin', areaId: 'relationships', subArea: 'Quality', name: 'Relationship check-in', kind: 'measurement', frequency: 'monthly', purpose: 'maintain',
    fields: [rate('value', 'How it is going', S.quality, 'Taking the month as a whole, how is the relationship?'), text('notes', 'Notes')],
    primary: 'value', aggregate: 'avg', goals: ['maintain'], source: 'manual' },

  /* -------------------------------------------------------- Friends & Social */
  { id: 'friendtime', areaId: 'social', subArea: 'Friends', name: 'Time with friends', kind: 'activity', frequency: 'event', purpose: 'habit',
    fields: [text('who', 'Who'), dur(), cat('what', 'What', ['Meal', 'Drinks', 'Call', 'Walk', 'Activity', 'Party', 'Other'], true),
      rate('quality', 'How it was', S.quality, 'How good was the time together?')],
    primary: 'minutes', aggregate: 'sum', goals: ['accumulate', 'frequency'], source: 'manual', popular: true },
  { id: 'socialevent', areaId: 'social', subArea: 'Social activities', name: 'Social event', kind: 'event', frequency: 'event', purpose: 'record',
    fields: [text('what', 'What'), count('people', 'People there'), rate('quality', 'How it was', S.quality, 'How did you find it?')],
    primary: 'quality', aggregate: 'count', goals: [], source: 'manual' },
  { id: 'loneliness', areaId: 'social', subArea: 'Quality', name: 'Feeling connected', kind: 'measurement', frequency: 'weekly', purpose: 'understand',
    fields: [rate('value', 'Connection', S.connection, 'This week, how connected did you feel to the people around you?')],
    primary: 'value', aggregate: 'avg', goals: ['maintain'], source: 'manual' },

  /* ------------------------------------------------------------------ Family */
  { id: 'familycontact', areaId: 'family', subArea: 'Contact', name: 'Family contact', kind: 'activity', frequency: 'event', purpose: 'habit',
    fields: [text('who', 'Who'), cat('how', 'How', ['Call', 'Visit', 'Message', 'Meal', 'Video call', 'Other'], true), dur(),
      rate('quality', 'How it was', S.quality, 'How did the contact feel?')],
    primary: 'minutes', aggregate: 'sum', goals: ['frequency'], source: 'manual' },
  { id: 'familyvisit', areaId: 'family', subArea: 'Interactions', name: 'Family visit', kind: 'event', frequency: 'event', purpose: 'record',
    fields: [text('who', 'Who'), num('days', 'Days', 'days'), rate('quality', 'How it was', S.quality, 'How was the visit?')],
    primary: 'quality', aggregate: 'count', goals: [], source: 'manual' },

  /* --------------------------------------------------------------- Work & Job */
  { id: 'jobstatus', areaId: 'work', subArea: 'Job', name: 'Employment status', kind: 'state', frequency: 'once', purpose: 'record',
    fields: [cat('status', 'Status', ['Employed', 'Self-employed', 'Freelancing', 'Studying', 'Looking', 'Between things', 'Other'], true), text('where', 'Company')],
    primary: 'status', aggregate: 'latest', goals: [], source: 'manual' },
  { id: 'deepwork', areaId: 'work', subArea: 'Job', name: 'Focused work', kind: 'activity', frequency: 'daily', purpose: 'goal',
    fields: [hm('hours', 'Time focused'), text('on', 'On what')], primary: 'hours', aggregate: 'sum', goals: ['accumulate'], source: 'manual', popular: true },
  { id: 'worksat', areaId: 'work', subArea: 'Satisfaction', name: 'Work satisfaction', kind: 'measurement', frequency: 'weekly', purpose: 'understand',
    fields: [rate('value', 'How work felt', S.ten, 'Taking the week as a whole, how was work?')],
    primary: 'value', aggregate: 'avg', goals: ['maintain'], source: 'manual' },
  { id: 'application', areaId: 'work', subArea: 'Applications', name: 'Job application', kind: 'event', frequency: 'event', purpose: 'goal',
    fields: [text('company', 'Company'), text('role', 'Role'), cat('stage', 'Stage', ['Applied', 'Screening', 'Interview', 'Offer', 'Rejected', 'Withdrawn'])],
    primary: 'stage', aggregate: 'count', goals: ['accumulate', 'frequency'], source: 'manual' },
  { id: 'interview', areaId: 'work', subArea: 'Job search', name: 'Interview', kind: 'event', frequency: 'event', purpose: 'record',
    fields: [text('company', 'Company'), cat('round', 'Round', ['Screening', 'First', 'Second', 'Final', 'Other'], true),
      rate('felt', 'How it went', S.quality, 'How do you think it went?')],
    primary: 'felt', aggregate: 'count', goals: [], source: 'manual' },
  { id: 'overtime', areaId: 'work', subArea: 'Job', name: 'Overtime', kind: 'measurement', frequency: 'weekly', purpose: 'understand',
    fields: [hm('hours', 'Extra time worked')], primary: 'hours', aggregate: 'sum', goals: ['cap'], source: 'manual' },

  /* ------------------------------------------------------------------ Career */
  { id: 'skillpractice', areaId: 'career', subArea: 'Skills', name: 'Skill practice', kind: 'activity', frequency: 'daily', purpose: 'goal',
    fields: [text('skill', 'Skill'), dur(), cat('how', 'How', ['Course', 'Reading', 'Building', 'Exercises', 'Teaching', 'Other'], true)],
    primary: 'minutes', aggregate: 'sum', goals: ['accumulate'], source: 'manual', popular: true },
  { id: 'project', areaId: 'career', subArea: 'Projects', name: 'Project work', kind: 'activity', frequency: 'event', purpose: 'goal',
    fields: [text('project', 'Project'), dur(), text('what', 'What you did')], primary: 'minutes', aggregate: 'sum', goals: ['accumulate'], source: 'manual' },
  { id: 'achievement', areaId: 'career', subArea: 'Achievements', name: 'Achievement', kind: 'event', frequency: 'event', purpose: 'record',
    fields: [text('what', 'What'), cat('kind', 'Kind', ['Shipped', 'Published', 'Promoted', 'Award', 'Certification', 'Other'], true)],
    primary: 'kind', aggregate: 'count', goals: [], source: 'manual' },
  { id: 'networking', areaId: 'career', subArea: 'Networking', name: 'Networking', kind: 'activity', frequency: 'event', purpose: 'habit',
    fields: [text('who', 'Who'), cat('how', 'How', ['Coffee', 'Call', 'Event', 'Message', 'Conference', 'Other'], true)],
    primary: 'how', aggregate: 'count', goals: ['frequency'], source: 'manual' },

  /* ------------------------------------------------------------------- Money */
  { id: 'expense', areaId: 'money', subArea: 'Expenses', name: 'Expense', kind: 'activity', frequency: 'manyPerDay', purpose: 'observe',
    fields: [cash(), cat('category', 'Category', ['Rent', 'Groceries', 'Eating out', 'Transport', 'Subscriptions', 'Shopping', 'Health', 'Sport', 'Books', 'Travel', 'Other'], true), text('note', 'Note')],
    primary: 'amount', aggregate: 'sum', goals: ['cap'], source: 'manual', popular: true },
  { id: 'income', areaId: 'money', subArea: 'Income', name: 'Income', kind: 'activity', frequency: 'event', purpose: 'observe',
    fields: [cash(), cat('category', 'Source', ['Salary', 'Freelance', 'Gift', 'Refund', 'Investment', 'Other'], true), text('note', 'Note')],
    primary: 'amount', aggregate: 'sum', goals: ['accumulate'], source: 'manual', popular: true },
  { id: 'savings', areaId: 'money', subArea: 'Savings', name: 'Savings balance', kind: 'measurement', frequency: 'monthly', purpose: 'goal',
    fields: [cash('value', 'Balance')], primary: 'value', aggregate: 'latest', goals: ['reach'], source: 'manual' },
  { id: 'debt', areaId: 'money', subArea: 'Debts', name: 'Debt balance', kind: 'measurement', frequency: 'monthly', purpose: 'goal',
    fields: [cash('value', 'Outstanding')], primary: 'value', aggregate: 'latest', goals: ['reach'], source: 'manual' },
  { id: 'investment', areaId: 'money', subArea: 'Investments', name: 'Investment value', kind: 'measurement', frequency: 'monthly', purpose: 'observe',
    fields: [cash('value', 'Value')], primary: 'value', aggregate: 'latest', goals: ['reach'], source: 'manual' },

  /* ------------------------------------------------------- Learning & Skills */
  { id: 'language', areaId: 'learning', subArea: 'Languages', name: 'Language study', kind: 'activity', frequency: 'daily', purpose: 'goal',
    fields: [cat('language', 'Language', ['German', 'Spanish', 'Italian', 'French', 'English', 'Other'], true), dur(),
      cat('skill', 'Skill', ['Speaking', 'Listening', 'Reading', 'Writing', 'Grammar', 'Vocabulary', 'Conversation', 'Other'], true), count('newWords', 'New words')],
    primary: 'minutes', aggregate: 'sum', goals: ['accumulate', 'frequency'], source: 'manual', popular: true },
  { id: 'bookfinished', areaId: 'learning', subArea: 'Reading', name: 'Book finished', kind: 'event', frequency: 'event', purpose: 'goal',
    fields: [text('title', 'Title'), text('author', 'Author'), count('pages', 'Pages'),
      cat('category', 'Category', ['Fiction', 'Non-fiction', 'Design', 'Career', 'Health', 'Language', 'Other'], true),
      rate('rating', 'Rating', S.stars, 'What did you make of it?')],
    primary: 'pages', aggregate: 'count', goals: ['accumulate', 'frequency'], source: 'manual', popular: true },
  { id: 'readingtime', areaId: 'learning', subArea: 'Reading', name: 'Reading time', kind: 'activity', frequency: 'daily', purpose: 'habit',
    fields: [dur(), text('what', 'What you read')], primary: 'minutes', aggregate: 'sum', goals: ['accumulate', 'frequency'], source: 'manual' },
  { id: 'course', areaId: 'learning', subArea: 'Courses', name: 'Course progress', kind: 'activity', frequency: 'event', purpose: 'goal',
    fields: [text('course', 'Course'), dur(), num('percent', 'Percent complete', '%')], primary: 'minutes', aggregate: 'sum', goals: ['accumulate'], source: 'manual' },

  /* ------------------------------------------------------ Habits & Routines */
  { id: 'habit', areaId: 'habits', subArea: 'Habits', name: 'Daily habit', kind: 'activity', frequency: 'daily', purpose: 'habit',
    fields: [bool('done', 'Done'), text('what', 'Which habit')], primary: 'done', aggregate: 'count', goals: ['frequency'], source: 'manual', popular: true },
  { id: 'habitcount', areaId: 'habits', subArea: 'Habits', name: 'Something you do many times a day', kind: 'activity', frequency: 'manyPerDay', purpose: 'habit',
    fields: [text('what', 'What'), count('times', 'How many')], primary: 'times', aggregate: 'sum', goals: ['maintain', 'accumulate'], source: 'manual' },
  { id: 'morningroutine', areaId: 'habits', subArea: 'Routines', name: 'Morning routine', kind: 'activity', frequency: 'daily', purpose: 'habit',
    fields: [bool('done', 'Completed'), clock('at', 'Started at')], primary: 'done', aggregate: 'count', goals: ['frequency'], source: 'manual' },
  { id: 'streakhabit', areaId: 'habits', subArea: 'Consistency', name: 'Weekly commitment', kind: 'activity', frequency: 'weekly', purpose: 'habit',
    fields: [bool('done', 'Done this week'), text('what', 'What')], primary: 'done', aggregate: 'count', goals: ['frequency'], source: 'manual' },

  /* --------------------------------------------------------------- Lifestyle */
  { id: 'leisure', areaId: 'lifestyle', subArea: 'Leisure', name: 'Free time', kind: 'activity', frequency: 'daily', purpose: 'understand',
    fields: [dur(), cat('what', 'Doing what', ['Reading', 'TV', 'Games', 'Music', 'Outdoors', 'Nothing', 'Other'], true)],
    primary: 'minutes', aggregate: 'sum', goals: [], source: 'manual' },
  { id: 'cooking', areaId: 'lifestyle', subArea: 'Daily life', name: 'Cooked at home', kind: 'activity', frequency: 'daily', purpose: 'habit',
    fields: [bool('done', 'Cooked')], primary: 'done', aggregate: 'count', goals: ['frequency'], source: 'manual' },
  { id: 'smoking', areaId: 'lifestyle', subArea: 'Substances', name: 'Smoking', kind: 'measurement', frequency: 'manyPerDay', purpose: 'goal',
    fields: [count('value', 'Cigarettes')], primary: 'value', aggregate: 'sum', goals: ['cap', 'reach'], source: 'manual' },

  /* --------------------------------------------------- Hobbies & Creativity */
  { id: 'practice', areaId: 'hobbies', subArea: 'Practice', name: 'Practice session', kind: 'activity', frequency: 'event', purpose: 'habit',
    fields: [text('what', 'What'), dur(), rate('quality', 'How it went', S.quality, 'How did the session go?')],
    primary: 'minutes', aggregate: 'sum', goals: ['accumulate', 'frequency'], source: 'manual' },
  { id: 'creating', areaId: 'hobbies', subArea: 'Creating', name: 'Made something', kind: 'event', frequency: 'event', purpose: 'record',
    fields: [text('what', 'What'), cat('kind', 'Kind', ['Wrote', 'Drew', 'Photographed', 'Built', 'Recorded', 'Other'], true)],
    primary: 'kind', aggregate: 'count', goals: ['frequency'], source: 'manual' },

  /* ----------------------------------------------------------- Home & Living */
  { id: 'livingsituation', areaId: 'home', subArea: 'Living situation', name: 'Living situation', kind: 'state', frequency: 'once', purpose: 'record',
    fields: [cat('situation', 'Situation', ['Alone', 'With partner', 'With family', 'Flatshare', 'Other'], true), text('where', 'Where')],
    primary: 'situation', aggregate: 'latest', goals: [], source: 'manual' },
  { id: 'chores', areaId: 'home', subArea: 'Household', name: 'Housework', kind: 'activity', frequency: 'weekly', purpose: 'habit',
    fields: [dur(), cat('what', 'What', ['Cleaning', 'Laundry', 'Cooking', 'Tidying', 'Repairs', 'Admin', 'Other'], true)],
    primary: 'minutes', aggregate: 'sum', goals: ['frequency'], source: 'manual' },
  { id: 'maintenance', areaId: 'home', subArea: 'Maintenance', name: 'Home fix or purchase', kind: 'event', frequency: 'event', purpose: 'record',
    fields: [text('what', 'What'), cash('cost', 'Cost')], primary: 'cost', aggregate: 'sum', goals: [], source: 'manual' },

  /* -------------------------------------------------------------- Digital Life */
  { id: 'screentime', areaId: 'digital', subArea: 'Screen time', name: 'Screen time', kind: 'measurement', frequency: 'daily', purpose: 'understand',
    fields: [hm('hours', 'Time on screens')], primary: 'hours', aggregate: 'avg', goals: ['cap'], source: 'import' },
  { id: 'socialmedia', areaId: 'digital', subArea: 'Social media', name: 'Social media', kind: 'measurement', frequency: 'daily', purpose: 'goal',
    fields: [dur()], primary: 'minutes', aggregate: 'sum', goals: ['cap'], source: 'import' },
  { id: 'focusblock', areaId: 'digital', subArea: 'Focus', name: 'Phone-free block', kind: 'activity', frequency: 'manyPerDay', purpose: 'habit',
    fields: [dur()], primary: 'minutes', aggregate: 'sum', goals: ['frequency'], source: 'manual' },

  /* ----------------------------------------------------------- Personal Growth */
  { id: 'journal', areaId: 'growth', subArea: 'Reflection', name: 'Journal entry', kind: 'activity', frequency: 'daily', purpose: 'habit',
    fields: [text('entry', 'What is on your mind'), rate('day', 'The day itself', S.quality, 'How was today, all things considered?')],
    primary: 'day', aggregate: 'avg', goals: ['frequency'], source: 'manual' },
  { id: 'gratitude', areaId: 'growth', subArea: 'Reflection', name: 'Gratitude', kind: 'activity', frequency: 'daily', purpose: 'habit',
    fields: [text('what', 'One good thing')], primary: 'what', aggregate: 'count', goals: ['frequency'], source: 'manual' },
  { id: 'milestone', areaId: 'growth', subArea: 'Milestones', name: 'Milestone', kind: 'event', frequency: 'event', purpose: 'record',
    fields: [text('what', 'What happened'), cat('kind', 'Kind', ['Personal', 'Work', 'Health', 'Relationship', 'Money', 'Other'], true)],
    primary: 'kind', aggregate: 'count', goals: [], source: 'manual' },
  { id: 'values', areaId: 'growth', subArea: 'Values', name: 'Living by your values', kind: 'measurement', frequency: 'monthly', purpose: 'understand',
    fields: [rate('value', 'Alignment', S.aligned, 'How much did this month look like the life you want?'), text('notes', 'Notes')],
    primary: 'value', aggregate: 'avg', goals: ['maintain'], source: 'manual' },

  /* --------------------------------------------------- Travel & Experiences */
  { id: 'trip', areaId: 'travel', subArea: 'Trips', name: 'Trip', kind: 'event', frequency: 'event', purpose: 'record',
    fields: [text('place', 'Where'), num('days', 'Days', 'days'), cash('cost', 'Cost'),
      rate('quality', 'How it was', S.quality, 'How was the trip?')],
    primary: 'days', aggregate: 'sum', goals: ['frequency'], source: 'manual' },
  { id: 'experience', areaId: 'travel', subArea: 'Experiences', name: 'Experience', kind: 'event', frequency: 'event', purpose: 'record',
    fields: [text('what', 'What'), cat('kind', 'Kind', ['Concert', 'Exhibition', 'Sport', 'Food', 'Nature', 'Other'], true),
      rate('quality', 'How it was', S.quality, 'How was it?')],
    primary: 'quality', aggregate: 'count', goals: [], source: 'manual' },
  { id: 'place', areaId: 'travel', subArea: 'Places', name: 'New place visited', kind: 'event', frequency: 'event', purpose: 'record',
    fields: [text('place', 'Place'), text('country', 'Country')], primary: 'place', aggregate: 'count', goals: ['accumulate'], source: 'manual' },
];

export const TEMPLATE_BY_ID = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));
export const templatesForArea = (areaId) => TEMPLATES.filter((t) => t.areaId === areaId);
export const popularForArea = (areaId) => templatesForArea(areaId).filter((t) => t.popular);
