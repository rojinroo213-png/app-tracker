/** A believable month of sample data, for trying the app and for portfolio screenshots. */
import { addDays } from '../lib/dates';
import { emptyState } from '../lib/state';

export function buildDemo(today, keep) {
  const s = emptyState();
  s.demo = true;
  s.profile = { ...s.profile, theme: keep?.theme ?? 'light', name: keep?.name || 'Rojin', city: keep?.city || '', onboarded: true };
  s.createdAt = addDays(today, -40);
  let n = 0;
  const stamp = (r) => ({ createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), ...r, id: r.id ?? `demo_${++n}` });
  const log = (back, cat, time, data, note = '') => s.logs.push(stamp({ cat, date: addDays(today, -back), time, data, note, title: TITLES[cat](data) }));

  for (let i = 34; i >= 0; i -= 1) {
    const wave = (i * 7) % 5;
    log(i, 'sleep', '07:30', { bed: ['23:10', '23:40', '00:20', '22:50', '23:30'][wave], woke: '07:15', quality: 3 + (wave % 3), deep: 18 + wave, awake: 4 + wave % 3 });
    log(i, 'health', '08:00', { record: 'Weight', weight: Math.round((58.4 - (34 - i) * 0.02 + wave / 20) * 10) / 10, energy: wave === 2 ? 2 : 3 + (wave % 2) });
    log(i, 'food', '12:45', { meal: 'Lunch', what: ['Chicken salad', 'Pasta', 'Soup and bread', 'Rice bowl', 'Wrap'][wave], where: wave < 3 ? 'Homemade' : 'Restaurant', calories: 480 + wave * 40, water: 500 });
    log(i, 'work', '09:00', { project: 'Design system', workType: wave === 1 ? 'Meeting' : 'Deep work', minutes: 100 + wave * 30, satisfaction: 3 + (wave % 3) });
    if (i % 2 === 0) log(i, 'sport', '17:00', { sport: ['Gym', 'Run', 'Yoga'][i % 3], minutes: 35 + wave * 8, distance: i % 3 === 1 ? 5.2 : '', calories: 260 + wave * 30, recovery: 3 });
    if (i % 3 === 0) log(i, 'books', '22:00', { book: 'Atomic Habits', author: 'James Clear', genre: 'Self-growth', pages: 14 + wave * 3, minutes: 25 + wave * 4 });
    if (i % 3 === 1) log(i, 'finance', '18:00', { type: 'Expense', amount: [23, 41, 12, 68, 35][wave], category: ['Groceries', 'Eating out', 'Transport', 'Groceries', 'Fun'][wave] });
    if (i % 4 === 1) log(i, 'learning', '19:00', { subject: 'Italian, unit 4', kind: 'Language', source: 'Course', minutes: 30 + wave * 5, lessons: 1, confidence: 3 });
    if (i % 4 === 2) log(i, 'social', '20:00', { person: 'Sara', relationship: 'Friend', interaction: 'Dinner', minutes: 120, quality: 4 });
    if (i % 5 === 0) log(i, 'podcast', '08:30', { show: 'The Daily', genre: 'News', episodes: 1, minutes: 28, rating: 4 });
    if (i % 5 === 3) log(i, 'home', '10:00', { activity: 'Dishes', minutes: 30, also: 'podcast' });
  }
  log(20, 'finance', '09:00', { type: 'Income', amount: 2650, category: 'Salary' });
  log(19, 'finance', '09:00', { type: 'Savings', amount: 680, category: 'Other' });
  log(21, 'finance', '09:00', { type: 'Expense', amount: 620, category: 'Rent' });

  const task = (title, back, time, extra) => s.tasks.push(stamp({ title, date: back == null ? '' : addDays(today, back), time, duration: 30, priority: 0, repeat: 'none', cat: 'work', subtasks: [], ...extra }));
  task('Morning routine', -20, '07:00', { repeat: 'daily', cat: 'health', desc: 'Meditation, hydrate', doneDates: [today, addDays(today, -1), addDays(today, -2)] });
  task('Deep work block', 0, '08:00', { duration: 120, priority: 1, projectId: 'demo_p1' });
  task('Submit monthly report', 0, '17:00', { priority: 1 });
  task('Buy groceries', 0, '18:00', { cat: 'home', priority: 2 });
  task('Gym: push routine', -14, '16:30', { repeat: 'weekly', cat: 'sport', duration: 60, priority: 3 });
  task('Renew gym membership', -1, '', { cat: 'sport', priority: 2 });
  task('Prepare invoice', null, '', { cat: 'finance' });
  task('Call the landlord', null, '', { cat: 'home', duration: 10 });
  task('Write button guidelines', 2, '10:00', { projectId: 'demo_p1', priority: 2 });
  task('Colour token audit', -3, '10:00', { projectId: 'demo_p1', done: true, doneAt: addDays(today, -3) });

  const event = (title, back, start, end, cat, location) => s.events.push(stamp({ title, date: addDays(today, back), start, end, cat, location }));
  event('Team sync', 0, '11:00', '11:30', 'work', 'Zoom');
  event('Client call', 0, '14:00', '14:45', 'work', 'Zoom');
  event('Dentist check-up', 2, '10:30', '11:15', 'health', 'City clinic');
  event('Dinner with Sara', 3, '19:00', '22:00', 'social', 'Trattoria');

  const ms = (title, done) => ({ id: `ms_${++n}`, title, done });
  s.projects.push(stamp({ id: 'demo_p1', name: 'Design system', area: 'work', deadline: addDays(today, 24), outcome: 'A documented component library', milestones: [ms('Audit existing components', true), ms('Publish foundations', true), ms('Component library', false), ms('Handoff to build', false)] }));
  s.projects.push(stamp({ id: 'demo_p2', name: 'Get fit for spring', area: 'sport', deadline: addDays(today, 89), milestones: [ms('Join the gym', true), ms('Run 5 km', true), ms('Run 10 km', false)] }));

  const goal = (title, cat, target, unit, frame, extra) => s.goals.push(stamp({ title, cat, target, unit, frame, type: 'total', initial: 0, start: addDays(today, -34), end: addDays(today, 40), ...extra }));
  goal('Run 50 km', 'sport', 50, 'km', 'long');
  goal('Read 12 books', 'books', 12, 'books', 'long', { initial: 9 });
  goal('Save €5,000', 'finance', 5000, '€', 'long', { initial: 2320 });
  goal('Train 3 times', 'sport', 3, 'times', 'week', { type: 'times' });
  goal('Study Italian for 20 hours', 'learning', 20, 'hours', 'long');
  goal('Spend under €900', 'finance', 900, '€', 'month', { type: 'under' });

  s.checkins = [['Drink 2 L of water', 'food'], ['Log weight', 'health'], ['Meditation', 'health']].map(([title, cat], i) => stamp({ id: `demo_c${i}`, title, cat }));
  for (let i = 0; i < 7; i += 1) {
    s.checkins.forEach((c, k) => { if ((i + k) % 4 !== 3 && !(i === 0 && k === 1)) s.checks.push(stamp({ id: `${c.id}_${addDays(today, -i)}`, checkinId: c.id, date: addDays(today, -i), done: true })); });
  }
  s.notes.push(stamp({ date: today, time: '11:00', text: 'Felt more energetic after morning stretching. Need to drink more water during meetings.' }));
  return s;
}

const TITLES = {
  sleep: () => 'Sleep', health: (d) => d.record, food: (d) => d.meal, work: (d) => d.project, sport: (d) => d.sport,
  books: (d) => d.book, finance: (d) => d.category, learning: (d) => d.subject, social: (d) => `Time with ${d.person}`,
  podcast: (d) => d.show, home: (d) => d.activity,
};
