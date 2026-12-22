import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { cloudConfigured, deviceName, onAuthChange, pull, push, supabase } from './cloud';
import { setWeekStart, todayISO } from './dates';
import { buildDemo } from '../data/demo';
import {
  COLLECTIONS, KEY, emptyState, live, loadState, mergeStates, nowISO, uid, upgrade,
} from './state';

const BACKUP = 'buddy:before-sample';
const Ctx = createContext(null);

export function StoreProvider({ children }) {
  const [state, setState] = useState(loadState);
  const [sync, setSync] = useState({ status: cloudConfigured ? 'signedOut' : 'off', user: null, at: null, message: null });
  const latest = useRef(state);
  latest.current = state;
  setWeekStart(state.profile.weekStartsOn);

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
      const merged = remote?.state ? mergeStates(latest.current, remote.state) : latest.current;
      if (remote?.state) setState((s) => ({ ...mergeStates(s, remote.state), editedAt: s.editedAt }));
      await push(user.id, merged, deviceName());
      setSync((s) => ({ ...s, status: 'idle', at: nowISO(), message: 'Up to date' }));
    } catch (err) {
      setSync((s) => ({ ...s, status: 'error', message: err.message }));
    }
  }, []);

  useEffect(() => {
    if (!cloudConfigured) return undefined;
    let alive = true;
    const seen = (user) => {
      if (!alive) return;
      setSync((s) => ({ ...s, user, status: user ? 'idle' : 'signedOut' }));
      if (user) runSync(user);
    };
    supabase.auth.getSession().then(({ data }) => seen(data?.session?.user ?? null));
    const off = onAuthChange(seen);
    return () => { alive = false; off(); };
  }, [runSync]);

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
    sync,
    syncNow: () => runSync(sync.user),
  }), [state, sync, save, importRecords, setProfile, resetAll, loadSample, leaveSample, importBackup, setDeleted, runSync]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
