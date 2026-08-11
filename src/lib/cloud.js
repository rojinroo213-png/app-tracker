import { createClient } from '@supabase/supabase-js';

/**
 * The cloud is strictly optional.
 *
 * Without credentials the whole module goes quiet and the app behaves exactly as it
 * always has — everything in this browser, nothing uploaded. With them, the same
 * local copy is still the working copy; the server just holds a mirror the other
 * device can pick up. That ordering is deliberate: the app must never need the
 * network to let you log something.
 */

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const cloudConfigured = Boolean(url && anonKey);

export const supabase = cloudConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
  : null;

const TABLE = 'dashboards';

/* ----------------------------------------------------------------- auth */

export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw new Error(friendly(error.message));
  return data;
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(friendly(error.message));
  return data;
}

export async function signOut() {
  await supabase.auth.signOut();
}

export async function currentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data?.user ?? null;
}

export const onAuthChange = (fn) => {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => fn(session?.user ?? null));
  return () => data.subscription.unsubscribe();
};

const friendly = (msg = '') => {
  if (/invalid login/i.test(msg)) return 'That email and password do not match an account.';
  if (/already registered/i.test(msg)) return 'That email already has an account — sign in instead.';
  if (/password/i.test(msg) && /6/.test(msg)) return 'Password needs to be at least six characters.';
  if (/rate limit|too many/i.test(msg)) return 'Too many attempts just now. Wait a minute and try again.';
  return msg || 'Something went wrong talking to the server.';
};

/* ---------------------------------------------------------------- data */

/** The server's copy, or null when this account has never pushed one. */
export async function pull(userId) {
  const { data, error } = await supabase
    .from(TABLE)
    .select('data, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(friendly(error.message));
  return data ? { state: data.data, updatedAt: data.updated_at } : null;
}

export async function push(userId, state, device) {
  const { error } = await supabase
    .from(TABLE)
    .upsert(
      { user_id: userId, data: state, updated_at: new Date().toISOString(), device },
      { onConflict: 'user_id' },
    );
  if (error) throw new Error(friendly(error.message));
}

/** A stable, human-readable name for this device, so you can tell them apart. */
export function deviceName() {
  const ua = navigator.userAgent;
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/iPad/.test(ua)) return 'iPad';
  if (/Android/.test(ua)) return 'Android phone';
  if (/Mac/.test(ua)) return 'Mac';
  if (/Windows/.test(ua)) return 'Windows PC';
  return 'This device';
}
