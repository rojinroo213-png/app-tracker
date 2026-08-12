import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AREAS, nextSlot } from '../data/areas';
import { TEMPLATE_BY_ID, allowsMultiple } from '../data/taxonomy';
import { buildDemo } from '../data/demo';
import { cloudConfigured, deviceName, onAuthChange, pull, push, supabase } from './cloud';
import { describeMerge, live, mergeStates } from './merge';
import { setCurrency } from './format';
import { setWeekStart, todayISO } from './dates';
import { blankValues, periodKey } from './trackers';

const KEY = 'life-dashboard:v3';
const VERSION = 3;
const StoreContext = createContext(null);

const uid = (p) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const now = () => new Date().toISOString();

export const emptyState = (today = todayISO()) => ({
  version: VERSION,
  createdAt: today,
  profile: {
    name: '', dob: '', gender: '', location: '', units: 'metric', currency: '€',
    languages: [], height: '', employment: '', relationship: '', living: '', onboarded: false,
    // Preferences
    themeMode: 'system',     // system | light | dark
    weekStartsOn: 1,         // 0 = Sunday, 1 = Monday
    openView: 'today',       // which view the app opens on
    showNotDue: false,       // show trackers that aren't due on Today by default
    confirmDeletes: true,
  },
  profileUpdatedAt: now(),
  areas: {},
  trackers: [],
  entries: [],
  goals: [],
});

export function refreshFromTemplate(tracker) {
  const tpl = TEMPLATE_BY_ID[tracker.templateId];
  if (!tpl) return tracker;

  const fields = tpl.fields.map((tf) => {
    const stored = tracker.fields?.find((f) => f.key === tf.key);
    if (!stored || tf.type !== 'category') return { ...tf };
    const extra = (stored.options ?? []).filter((o) => o !== 'Other' && !tf.options.includes(o));
    const base = tf.options.filter((o) => o !== 'Other');
    return { ...tf, options: [...base, ...extra, ...(tf.allowOther ? ['Other'] : [])] };
  });

  return {
    ...tracker,
    fields,
    primary: tpl.primary,
    aggregate: tpl.aggregate,
    kind: tpl.kind,
    subArea: tpl.subArea,
    frequency: tracker.frequencyEdited ? tracker.frequency : tpl.frequency,
  };
}

const load = (today) => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState(today);
    const parsed = JSON.parse(raw);
    if (parsed?.version !== VERSION) return emptyState(today);
    return {
      ...emptyState(today),
      ...parsed,
      profile: { ...emptyState(today).profile, ...parsed.profile },
      trackers: (parsed.trackers ?? []).map(refreshFromTemplate),
    };
  } catch {
    return emptyState(today);
  }
};

export function trackerFromTemplate(templateId, overrides = {}) {
  const t = TEMPLATE_BY_ID[templateId];
  if (!t) return null;
  return {
    id: uid('tr'),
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
    createdAt: todayISO(),
    updatedAt: now(),
    ...overrides,
  };
}

export function StoreProvider({ children }) {
  const today = todayISO();
  const [state, setState] = useState(() => load(today));
  const [sync, setSync] = useState({
    status: cloudConfigured ? 'signedOut' : 'off',
    user: null, lastSyncedAt: null, message: null, pending: false,
  });

  // Preferences the pure helper modules read, applied before anything renders.
  setCurrency(state.profile?.currency);
  setWeekStart(state.profile?.weekStartsOn ?? 1);

  // The pusher needs the newest state without re-subscribing on every keystroke.
  const latest = useRef(state);
  latest.current = state;

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch { /* quota — the session keeps working, it just won't survive a reload */ }
  }, [state]);

  /* ------------------------------------------------------- record helpers */

  /** Every write stamps the record, which is what lets two devices merge later. */
  const patchRecord = (r, patch) => ({ ...r, ...patch, updatedAt: now() });

  const mutate = (fn) => setState((s) => ({ ...fn(s), lastLocalEdit: now() }));

  /* ------------------------------------------------------------- profile */

  const setProfile = useCallback((patch) => {
    mutate((s) => ({ ...s, profile: { ...s.profile, ...patch }, profileUpdatedAt: now() }));
  }, []);

  /* --------------------------------------------------------------- areas */

  const activateArea = useCallback((areaId) => {
    mutate((s) => (s.areas[areaId] ? s
      : { ...s, areas: { ...s.areas, [areaId]: { slot: nextSlot(s.areas), activatedAt: now() } } }));
  }, []);

  const deactivateArea = useCallback((areaId) => {
    mutate((s) => {
      const areas = { ...s.areas };
      delete areas[areaId];
      return { ...s, areas, trackers: s.trackers.map((t) => (t.areaId === areaId ? patchRecord(t, { archived: true }) : t)) };
    });
  }, []);

  /* ------------------------------------------------------------ trackers */

  const addTracker = useCallback((tracker) => {
    const withId = { ...tracker, id: tracker.id || uid('tr'), updatedAt: now() };
    mutate((s) => ({
      ...s,
      areas: s.areas[withId.areaId] ? s.areas : { ...s.areas, [withId.areaId]: { slot: nextSlot(s.areas), activatedAt: now() } },
      trackers: [...s.trackers, withId],
    }));
    return withId;
  }, []);

  const addTrackersFromTemplates = useCallback((templateIds) => {
    mutate((s) => {
      const made = templateIds.map((id) => trackerFromTemplate(id)).filter(Boolean);
      const areas = { ...s.areas };
      made.forEach((t) => { if (!areas[t.areaId]) areas[t.areaId] = { slot: nextSlot(areas), activatedAt: now() }; });
      return { ...s, areas, trackers: [...s.trackers, ...made] };
    });
  }, []);

  const updateTracker = useCallback((id, patch) => {
    mutate((s) => ({
      ...s,
      trackers: s.trackers.map((t) => {
        if (t.id !== id) return t;
        const edited = patch.frequency && patch.frequency !== t.frequency ? { frequencyEdited: true } : {};
        return patchRecord(t, { ...patch, ...edited });
      }),
    }));
  }, []);

  /** Soft delete: the record stays as a tombstone so the other device deletes it too. */
  const deleteTracker = useCallback((id) => {
    mutate((s) => ({
      ...s,
      trackers: s.trackers.map((t) => (t.id === id ? patchRecord(t, { deletedAt: now() }) : t)),
      entries: s.entries.map((e) => (e.trackerId === id ? patchRecord(e, { deletedAt: now() }) : e)),
      goals: s.goals.map((g) => (g.trackerId === id ? patchRecord(g, { deletedAt: now() }) : g)),
    }));
  }, []);

  /* ------------------------------------------------------------- entries */

  const logEntry = useCallback((trackerId, date, values, entryId, opts = {}) => {
    mutate((s) => {
      const tracker = s.trackers.find((t) => t.id === trackerId);
      if (!tracker) return s;
      const payload = { trackerId, date, values, note: values?.note ?? '', none: Boolean(opts.none), deletedAt: undefined };

      if (entryId) {
        return { ...s, entries: s.entries.map((e) => (e.id === entryId ? patchRecord(e, payload) : e)).sort(byDate) };
      }
      if (!allowsMultiple(tracker.frequency)) {
        const key = periodKey(tracker.frequency, date);
        const existing = s.entries.find((e) => !e.deletedAt && e.trackerId === trackerId && periodKey(tracker.frequency, e.date) === key);
        if (existing) {
          return { ...s, entries: s.entries.map((e) => (e.id === existing.id ? patchRecord(e, payload) : e)).sort(byDate) };
        }
      }
      return { ...s, entries: [...s.entries, { ...payload, id: uid('en'), loggedAt: now(), updatedAt: now() }].sort(byDate) };
    });
  }, []);

  const logNothing = useCallback((trackerId, date) => {
    mutate((s) => {
      const tracker = s.trackers.find((t) => t.id === trackerId);
      if (!tracker) return s;
      const cleared = s.entries.map((e) => (
        e.trackerId === trackerId && e.date === date && !e.deletedAt ? patchRecord(e, { deletedAt: now() }) : e));
      return {
        ...s,
        entries: [...cleared, { id: uid('en'), trackerId, date, values: {}, none: true, loggedAt: now(), updatedAt: now() }].sort(byDate),
      };
    });
  }, []);

  const clearPeriod = useCallback((trackerId, date) => {
    mutate((s) => {
      const tracker = s.trackers.find((t) => t.id === trackerId);
      if (!tracker) return s;
      const key = periodKey(tracker.frequency, date);
      return {
        ...s,
        entries: s.entries.map((e) => (
          e.trackerId === trackerId && !e.deletedAt && periodKey(tracker.frequency, e.date) === key
            ? patchRecord(e, { deletedAt: now() }) : e)),
      };
    });
  }, []);

  const deleteEntry = useCallback((id) => {
    mutate((s) => ({ ...s, entries: s.entries.map((e) => (e.id === id ? patchRecord(e, { deletedAt: now() }) : e)) }));
  }, []);

  /**
   * Undo a whole day. Logging the wrong date, or a day entered twice, is common
   * enough that removing it one entry at a time is its own small punishment.
   */
  const clearDay = useCallback((date) => {
    mutate((s) => ({
      ...s,
      entries: s.entries.map((e) => (e.date === date && !e.deletedAt ? patchRecord(e, { deletedAt: now() }) : e)),
    }));
  }, []);

  /** How much a `clearDay` would remove — so the confirmation can be specific. */
  const countForDay = useCallback(
    (date) => latest.current.entries.filter((e) => e.date === date && !e.deletedAt).length,
    [],
  );

  /* --------------------------------------------------------------- goals */

  const addGoal = useCallback((goal) => {
    const withId = { ...goal, id: goal.id || uid('gl'), createdAt: todayISO(), updatedAt: now(), status: goal.status || 'active' };
    mutate((s) => ({ ...s, goals: [...s.goals, withId] }));
    return withId;
  }, []);

  const updateGoal = useCallback((id, patch) => {
    mutate((s) => ({ ...s, goals: s.goals.map((g) => (g.id === id ? patchRecord(g, patch) : g)) }));
  }, []);

  const deleteGoal = useCallback((id) => {
    mutate((s) => ({ ...s, goals: s.goals.map((g) => (g.id === id ? patchRecord(g, { deletedAt: now() }) : g)) }));
  }, []);

  /* ------------------------------------------------------------ lifecycle */

  const completeOnboarding = useCallback((payload) => {
    mutate((s) => {
      const areas = {};
      payload.areaIds.forEach((id) => { areas[id] = { slot: nextSlot(areas), activatedAt: now() }; });
      const trackers = payload.trackers.map((cfg) =>
        trackerFromTemplate(cfg.templateId, {
          frequency: cfg.frequency, required: cfg.required, purpose: cfg.purpose, daysOfWeek: cfg.daysOfWeek ?? [],
          frequencyEdited: cfg.frequency !== TEMPLATE_BY_ID[cfg.templateId]?.frequency,
        }),
      ).filter(Boolean);
      const goals = (payload.goals || []).map((g) => {
        const tracker = trackers.find((t) => t.templateId === g.templateId);
        return tracker ? { ...g, id: uid('gl'), trackerId: tracker.id, status: 'active', createdAt: todayISO(), updatedAt: now() } : null;
      }).filter(Boolean);

      const entries = Object.entries(payload.firstLog || {}).map(([templateId, values]) => {
        const tracker = trackers.find((t) => t.templateId === templateId);
        if (!tracker || !Object.values(values).some((v) => v !== '' && v != null && v !== false)) return null;
        return { id: uid('en'), trackerId: tracker.id, date: todayISO(), values, loggedAt: now(), updatedAt: now() };
      }).filter(Boolean);

      return {
        ...s,
        profile: { ...s.profile, ...payload.profile, onboarded: true },
        profileUpdatedAt: now(),
        areas, trackers, goals, entries,
      };
    });
  }, []);

  const loadDemo = useCallback(() => mutate(() => ({ ...buildDemo(today), profileUpdatedAt: now() })), [today]);
  const resetAll = useCallback(() => mutate(() => emptyState(today)), [today]);

  /**
   * Leave the sample year behind. Keeps the preferences that are genuinely yours
   * (theme, units, currency, week start) and throws away the invented life.
   */
  const startFresh = useCallback(() => {
    mutate((s) => {
      const blank = emptyState(today);
      const { themeMode, weekStartsOn, openView, showNotDue, units, currency } = s.profile;
      return { ...blank, profile: { ...blank.profile, themeMode, weekStartsOn, openView, showNotDue, units, currency } };
    });
  }, [today]);

  /** Re-run onboarding without touching anything already logged. */
  const rerunSetup = useCallback(() => {
    mutate((s) => ({ ...s, profile: { ...s.profile, onboarded: false }, profileUpdatedAt: now() }));
  }, []);
  const clearEntries = useCallback(() => {
    mutate((s) => ({ ...s, entries: s.entries.map((e) => (e.deletedAt ? e : patchRecord(e, { deletedAt: now() }))) }));
  }, []);

  const importState = useCallback((json) => {
    const next = typeof json === 'string' ? JSON.parse(json) : json;
    if (!next?.trackers) throw new Error('That file does not look like a Life Dashboard export.');
    mutate(() => ({ ...emptyState(today), ...next, version: VERSION }));
  }, [today]);

  /* ---------------------------------------------------------------- sync */

  const runSync = useCallback(async (user, { silent = false } = {}) => {
    if (!user || !supabase) return;
    if (!navigator.onLine) {
      setSync((s) => ({ ...s, status: 'offline', message: 'No connection — your logs are safe on this device.' }));
      return;
    }
    setSync((s) => ({ ...s, status: 'syncing', message: silent ? s.message : 'Syncing…' }));
    try {
      const remote = await pull(user.id);
      const before = latest.current;
      const merged = remote?.state ? mergeStates(before, remote.state) : before;
      if (remote?.state) setState({ ...merged, lastLocalEdit: before.lastLocalEdit });
      await push(user.id, merged, deviceName());
      setSync((s) => ({
        ...s, status: 'idle', pending: false, lastSyncedAt: now(),
        message: remote?.state ? describeMerge(before, merged) : 'First copy saved to your account.',
      }));
    } catch (err) {
      setSync((s) => ({ ...s, status: 'error', message: err.message }));
    }
  }, []);

  // Follow the signed-in account, and sync once whenever it changes.
  useEffect(() => {
    if (!cloudConfigured) return undefined;
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      const user = data?.session?.user ?? null;
      setSync((s) => ({ ...s, user, status: user ? 'idle' : 'signedOut' }));
      if (user) runSync(user);
    });
    const unsubscribe = onAuthChange((user) => {
      if (!alive) return;
      setSync((s) => ({ ...s, user, status: user ? 'idle' : 'signedOut', message: null }));
      if (user) runSync(user);
    });
    return () => { alive = false; unsubscribe(); };
  }, [runSync]);

  // Push local edits shortly after they settle, so a phone entry reaches the PC
  // without the user thinking about it.
  const editStamp = state.lastLocalEdit;
  useEffect(() => {
    if (!sync.user || !editStamp) return undefined;
    setSync((s) => (s.pending ? s : { ...s, pending: true }));
    const t = setTimeout(() => runSync(sync.user, { silent: true }), 2500);
    return () => clearTimeout(t);
  }, [editStamp, sync.user, runSync]);

  // And whenever the app comes back to the foreground or the network returns.
  useEffect(() => {
    if (!sync.user) return undefined;
    const onWake = () => { if (document.visibilityState === 'visible') runSync(sync.user, { silent: true }); };
    document.addEventListener('visibilitychange', onWake);
    window.addEventListener('online', onWake);
    return () => {
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('online', onWake);
    };
  }, [sync.user, runSync]);

  const syncNow = useCallback(() => runSync(sync.user), [runSync, sync.user]);

  /* -------------------------------------------------------------- derived */

  // Tombstones stay in state so they can be synced, but nothing downstream sees them.
  const trackers = useMemo(() => live(state.trackers).map(refreshFromTemplate), [state.trackers]);
  const entries = useMemo(() => live(state.entries), [state.entries]);
  const goals = useMemo(() => live(state.goals), [state.goals]);
  const liveTrackers = useMemo(() => trackers.filter((t) => !t.archived), [trackers]);
  const activeAreas = useMemo(
    () => AREAS.filter((a) => state.areas[a.id]).map((a) => ({ ...a, ...state.areas[a.id] })),
    [state.areas],
  );

  const value = useMemo(
    () => ({
      ...state,
      trackers, entries, goals, liveTrackers, activeAreas, today,
      trackerById: Object.fromEntries(trackers.map((t) => [t.id, t])),
      setProfile, activateArea, deactivateArea,
      addTracker, addTrackersFromTemplates, updateTracker, deleteTracker,
      logEntry, logNothing, clearPeriod, clearDay, countForDay, deleteEntry,
      addGoal, updateGoal, deleteGoal,
      completeOnboarding, loadDemo, resetAll, startFresh, rerunSetup, clearEntries, importState,
      blankFor: (tracker) => blankValues(tracker),
      sync, syncNow, cloudConfigured,
    }),
    [state, trackers, entries, goals, liveTrackers, activeAreas, today, setProfile, activateArea,
      deactivateArea, addTracker, addTrackersFromTemplates, updateTracker, deleteTracker, logEntry,
      logNothing, clearPeriod, clearDay, countForDay, deleteEntry, addGoal, updateGoal, deleteGoal,
      completeOnboarding, loadDemo, resetAll, startFresh, rerunSetup, clearEntries, importState, sync, syncNow],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

const byDate = (a, b) => a.date.localeCompare(b.date);

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
};
