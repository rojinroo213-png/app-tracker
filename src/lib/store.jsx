import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { cloudConfigured, deviceName, emailLink, linkReady, onAuthChange, pull, push, supabase } from './cloud';
import { setWeekStart, todayISO } from './dates';
import { registerCategories } from '../data/categories';
import { buildDemo } from '../data/demo';
import {
  COLLECTIONS, KEY, emptyState, live, loadState, mergeStates, nowISO, uid, upgrade,
} from './state';

const BACKUP = 'buddy:before-sample';
const SIGNED_IN = 'buddy:signed-in'; // lets a signed-in device open offline
const OWNER = 'buddy:owner'; // whose entries are in this browser
const Ctx = createContext(null);

export function StoreProvider({ children }) {
  const [state, setState] = useState(loadState);
  const [sync, setSync] = useState({
    status: cloudConfigured ? 'signedOut' : 'off', user: null, at: null, message: null,
    ready: !cloudConfigured, synced: false, recovering: emailLink?.type === 'recovery',
  });
  const latest = useRef(state);
  latest.current = state;
  setWeekStart(state.profile.weekStartsOn);
  registerCategories(state.categories, [state.logs, state.tasks, state.events, state.goals, state.checkins].flatMap((list) => list.map((r) => r.cat)));

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full */ }
  }, [state]);

  const mutate = useCallback((fn) => setState((s) => ({ ...fn(s), editedAt: nowISO() })), []);

  /** Create or update a record in a collection. Returns its id. */
  const save = useCallback((kind, record) => {
    const id = record.id || uid(kind.slice(0, 2));
    mutate((s) => {
      const have = s[kind].find((r) => r.id === id);
      const next = { createdAt: nowISO(), ...have, ...record, id, updatedAt: nowISO() };
      return { ...s, [kind]: have ? s[kind].map((r) => (r.id === id ? next : r)) : [...s[kind], next] };
    });
    return id;
  }, [mutate]);

  /** Bulk insert from an import; ids already present are refreshed, deleted ones stay deleted. */
  const importRecords = useCallback((kind, records) => {
    mutate((s) => {
      const map = new Map(s[kind].map((r) => [r.id, r]));
      records.forEach((r) => {
        const have = map.get(r.id);
        if (have?.deletedAt) return;
        map.set(r.id, { createdAt: nowISO(), ...have, ...r, updatedAt: nowISO() });
      });
      return { ...s, [kind]: [...map.values()] };
    });
  }, [mutate]);

  const setDeleted = useCallback((kind, id, deleted) => {
    mutate((s) => ({
      ...s,
      [kind]: s[kind].map((r) => (r.id === id ? { ...r, deletedAt: deleted ? nowISO() : undefined, updatedAt: nowISO() } : r)),
    }));
  }, [mutate]);

  const setProfile = useCallback((patch) => {
    mutate((s) => ({ ...s, profile: { ...s.profile, ...patch }, profileUpdatedAt: nowISO() }));
  }, [mutate]);

  /* ---------------------------------------------------------- lifecycle */

  const loadSample = useCallback(() => {
    if (!latest.current.demo) localStorage.setItem(BACKUP, JSON.stringify(latest.current));
    setState(buildDemo(todayISO(), latest.current.profile));
  }, []);

  const leaveSample = useCallback(() => {
    const raw = localStorage.getItem(BACKUP);
    setState(raw ? upgrade(JSON.parse(raw)) : emptyState());
    localStorage.removeItem(BACKUP);
  }, []);

  const resetAll = useCallback(() => {
    // Mark every record deleted rather than dropping it, so other devices follow.
    mutate((s) => ({
      ...s,
      legacy: undefined,
      ...Object.fromEntries(COLLECTIONS.map((k) => [k, s[k].map((r) => ({ ...r, deletedAt: nowISO(), updatedAt: nowISO() }))])),
    }));
  }, [mutate]);

  const importBackup = useCallback((json) => {
    const next = upgrade(JSON.parse(json));
    if (!next) throw new Error('That file is not a Buddy backup.');
    mutate((s) => mergeStates(s, next));
  }, [mutate]);

  /* --------------------------------------------------------------- sync */

  const runSync = useCallback(async (user) => {
    if (!user || !supabase || latest.current.demo) return; // sample data never leaves the device
    if (!navigator.onLine) { setSync((s) => ({ ...s, status: 'offline', message: 'Offline. Your logs are safe on this device.' })); return; }
    setSync((s) => ({ ...s, status: 'syncing' }));
    try {
      const remote = await pull(user.id);
      if (localStorage.getItem(OWNER) !== user.id) return; // another account took over meanwhile
      const merged = remote?.state ? mergeStates(latest.current, remote.state) : latest.current;
      if (remote?.state) setState((s) => ({ ...mergeStates(s, remote.state), editedAt: s.editedAt }));
      await push(user.id, merged, deviceName());
      setSync((s) => ({ ...s, status: 'idle', at: nowISO(), message: 'Up to date', synced: true }));
    } catch (err) {
      setSync((s) => ({ ...s, status: 'error', message: err.message }));
    }
  }, []);

  /**
   * Entries made before the first sign-in join that account. A different account on the
   * same device gets its own copy, so one person's days never flow into another's.
   */
  const adopt = useCallback((id) => {
    if (latest.current.demo) {
      const raw = localStorage.getItem(BACKUP);
      latest.current = raw ? upgrade(JSON.parse(raw)) : emptyState();
      localStorage.removeItem(BACKUP);
      setState(latest.current);
    }
    const owner = localStorage.getItem(OWNER);
    if (owner === id) return;
    if (owner) {
      localStorage.setItem(`${KEY}:${owner}`, JSON.stringify(latest.current));
      const mine = localStorage.getItem(`${KEY}:${id}`);
      latest.current = mine ? upgrade(JSON.parse(mine)) : emptyState();
      setState(latest.current);
    }
    localStorage.setItem(OWNER, id);
  }, []);

  useEffect(() => {
    if (!cloudConfigured) return undefined;
    let alive = true;
    const seen = (user, event) => {
      if (!alive) return;
      if (event === 'INITIAL_SESSION') return; // getSession below covers the start
      if (user) {
        adopt(user.id);
        localStorage.setItem(SIGNED_IN, '1');
      } else if (event === 'SIGNED_OUT') localStorage.removeItem(SIGNED_IN);
      setSync((s) => ({
        ...s, ready: true, user,
        status: user ? 'idle' : 'signedOut',
        synced: Boolean(user) && s.user?.id === user.id && s.synced,
      }));
      // Deferred: the auth library must finish before it can be called again.
      if (user) setTimeout(() => runSync(user), 0);
    };
    linkReady.then(() => supabase.auth.getSession()).then(({ data, error }) => {
      const user = data?.session?.user ?? null;
      // No session and no error means signed out; an error (offline) keeps the device usable.
      seen(user, !user && !error ? 'SIGNED_OUT' : undefined);
    });
    const off = onAuthChange(seen);
    return () => { alive = false; off(); };
  }, [runSync, adopt]);

  useEffect(() => {
    if (!sync.user || !state.editedAt) return undefined;
    const t = setTimeout(() => runSync(sync.user), 2500);
    return () => clearTimeout(t);
  }, [state.editedAt, sync.user, runSync]);

  useEffect(() => {
    if (!sync.user) return undefined;
    const wake = () => { if (document.visibilityState === 'visible') runSync(sync.user); };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => { document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); };
  }, [sync.user, runSync]);

  const value = useMemo(() => ({
    state,
    profile: state.profile,
    today: todayISO(),
    ...Object.fromEntries(COLLECTIONS.map((k) => [k, live(state[k])])),
    isDemo: Boolean(state.demo),
    save, importRecords, setProfile, resetAll, loadSample, leaveSample, importBackup,
    remove: (kind, id) => setDeleted(kind, id, true),
    restore: (kind, id) => setDeleted(kind, id, false),
    sync: { ...sync, remembered: Boolean(localStorage.getItem(SIGNED_IN)) },
    syncNow: () => runSync(sync.user),
    endRecovery: () => setSync((s) => ({ ...s, recovering: false })),
  }), [state, sync, save, importRecords, setProfile, resetAll, loadSample, leaveSample, importBackup, setDeleted, runSync]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
