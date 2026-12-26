/** Shape of the saved document, merging between devices, and upgrading the old app's data. */
import { todayISO } from './dates';
import { fromV3 } from './upgrade';

export const KEY = 'buddy:v4';
export const OLD_KEY = 'life-dashboard:v3'; // left untouched, as a safety copy

export const COLLECTIONS = ['logs', 'tasks', 'events', 'projects', 'goals', 'notes', 'sessions', 'checkins', 'checks', 'categories'];

export const uid = (p = 'id') => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export const nowISO = () => new Date().toISOString();

export const defaultProfile = () => ({
  name: '', city: '', currency: '€', weightUnit: 'kg', distanceUnit: 'km', timeFormat: '24', weekStartsOn: 1,
  theme: 'light', compactRows: false, showIcons: true, onboarded: false, photo: '',
  categories: ['social', 'podcast', 'books', 'sleep', 'health', 'finance', 'food', 'sport', 'work', 'learning', 'home'],
  notify: { deadlines: true, missed: true, reminders: true, recurring: true, evening: false, weekly: false },
  hours: { days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00', lunchStart: '12:30', lunchEnd: '13:15' },
  currentlyReading: null,
});

export const emptyState = () => ({
  version: 4,
  createdAt: todayISO(),
  profile: defaultProfile(),
  profileUpdatedAt: '', // empty, so a signed-in account's settings win over a blank device
  ...Object.fromEntries(COLLECTIONS.map((k) => [k, []])),
});

export const normalise = (s) => {
  const base = emptyState();
  const profile = { ...base.profile, ...s?.profile };
  profile.notify = { ...base.profile.notify, ...s?.profile?.notify };
  profile.hours = { ...base.profile.hours, ...s?.profile?.hours };
  return { ...base, ...s, profile, ...Object.fromEntries(COLLECTIONS.map((k) => [k, s?.[k] ?? []])) };
};

export const live = (list) => (list ?? []).filter((r) => !r.deletedAt);

const stamp = (r) => r?.updatedAt ?? r?.createdAt ?? '';
const mergeList = (mine, theirs, cutoff) => {
  const out = new Map(mine.map((r) => [r.id, r]));
  theirs.forEach((r) => {
    const have = out.get(r.id);
    if (!have || stamp(r) > stamp(have)) out.set(r.id, r);
  });
  return [...out.values()].filter((r) => !r.deletedAt || r.deletedAt > cutoff);
};

/** Record by record, newest edit wins, so two devices never wipe each other. */
export function mergeStates(mine, remoteRaw) {
  const theirs = upgrade(remoteRaw);
  if (!theirs) return mine;
  const cutoff = new Date(Date.now() - 90 * 86400000).toISOString();
  const newer = (theirs.profileUpdatedAt || '') > (mine.profileUpdatedAt || '');
  return {
    ...mine,
    profile: newer ? theirs.profile : mine.profile,
    profileUpdatedAt: newer ? theirs.profileUpdatedAt : mine.profileUpdatedAt,
    legacy: mine.legacy ?? theirs.legacy,
    createdAt: [mine.createdAt, theirs.createdAt].filter(Boolean).sort()[0],
    ...Object.fromEntries(COLLECTIONS.map((k) => [k, mergeList(mine[k], theirs[k], cutoff)])),
  };
}

/* ------------------------------------------------- upgrading the old app */

export function upgrade(raw) {
  if (!raw) return null;
  if (raw.version === 4) return normalise(raw);
  if (!raw.trackers) return null;
  return fromV3(raw, emptyState());
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalise(JSON.parse(raw));
    const old = localStorage.getItem(OLD_KEY);
    if (old) return upgrade(JSON.parse(old)) ?? emptyState();
  } catch { /* unreadable storage: start clean without overwriting the old key */ }
  return emptyState();
}
