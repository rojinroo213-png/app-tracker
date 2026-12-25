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

// Values pasted into a .env file routinely arrive with stray quotes or a trailing
// newline, which produces a confusing network failure rather than a clear one.
const clean = (v) => (typeof v === 'string' ? v.trim().replace(/^["']|["']$/g, '') : '');

// The dashboard also shows the address with an API path on the end; keep only the project part.
const url = clean(import.meta.env.VITE_SUPABASE_URL).replace(/\/(rest|auth)\/v1\/?$/i, '').replace(/\/+$/, '');
const anonKey = clean(import.meta.env.VITE_SUPABASE_ANON_KEY);

/** Placeholders from .env.example must not count as configured. */
const looksReal = (u, k) =>
  /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(u)
  && !/your-project-ref/i.test(u)
  && k.length > 30
  && !/your-anon/i.test(k);

export const cloudConfigured = looksReal(url, anonKey);

/** Why it isn't configured, in words that point at the fix. */
export const configProblem = (() => {
  if (!url && !anonKey) return 'No Supabase keys are set in this build.';
  if (!url) return 'VITE_SUPABASE_URL is missing.';
  if (!anonKey) return 'VITE_SUPABASE_ANON_KEY is missing.';
  if (/your-project-ref/i.test(url) || /your-anon/i.test(anonKey)) {
    return 'The keys are still the example placeholders — replace them with your own project values.';
  }
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(url)) {
    return `VITE_SUPABASE_URL should look like https://abcdefgh.supabase.co — got "${url.slice(0, 48)}".`;
  }
  if (url.includes(`//${anonKey}.`)) return 'VITE_SUPABASE_ANON_KEY holds the project ID, not the key. Copy the “anon” or “publishable” key from Project Settings → API Keys.';
  if (anonKey.length <= 30) return 'VITE_SUPABASE_ANON_KEY looks too short to be the anon public key.';
  return null;
})();

// Links in the account emails come back with the sign-in in the address (#access_token=…).
// Read it before the app starts, then tidy the address bar.
const linkParams = (() => {
  if (!cloudConfigured) return null;
  const params = new URLSearchParams(window.location.hash.slice(1));
  if (!params.get('access_token') && !params.get('error_description')) return null;
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  return params;
})();

export const emailLink = linkParams && { type: linkParams.get('type'), error: linkParams.get('error_description'), code: linkParams.get('error_code') };

export const supabase = cloudConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
  : null;

/** Resolves once a sign-in carried by an email link has been applied. */
export const linkReady = linkParams?.get('access_token')
  ? supabase.auth.setSession({ access_token: linkParams.get('access_token'), refresh_token: linkParams.get('refresh_token') }).catch(() => {})
  : Promise.resolve();

const TABLE = 'dashboards';

/* ----------------------------------------------------------------- auth */

export async function signUp(email, password) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    // Without this the confirmation link points at Supabase's default Site URL —
    // usually localhost:3000 — instead of wherever this app is actually running.
    options: { emailRedirectTo: window.location.origin },
  });
  if (error) throw new Error(friendly(error.message));
  // An address that is already registered comes back as a user with no identities.
  if (data.user && data.user.identities?.length === 0) throw new Error('That email already has an account — sign in instead.');
  return data;
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(friendly(error.message));
  return data;
}

/** Whether Google sign-in has been switched on for this Supabase project. */
export async function googleEnabled() {
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey } });
    return Boolean((await res.json()).external?.google);
  } catch {
    return false;
  }
}

/** Leaves for Google and comes back signed in, the same way an email link does. */
export async function signInWithGoogle() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin, queryParams: { prompt: 'select_account' } },
  });
  if (error) throw new Error(friendly(error.message));
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(friendly(error.message));
}

export async function resetPassword(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
  if (error) throw new Error(friendly(error.message));
}

export async function changePassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error(friendly(error.message));
}

export async function currentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data?.user ?? null;
}

export const onAuthChange = (fn) => {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((event, session) => fn(session?.user ?? null, event));
  return () => data.subscription.unsubscribe();
};

const friendly = (msg = '') => {
  if (/invalid login/i.test(msg)) return 'That email and password do not match an account. If you just signed up, confirm the email first.';
  if (/already registered|already been registered/i.test(msg)) return 'That email already has an account — sign in instead.';
  if (/email not confirmed/i.test(msg)) return 'Check your inbox and click the confirmation link, then sign in. (Or switch off "Confirm email" in Supabase → Authentication → Email.)';
  if (/password/i.test(msg) && /6|short/i.test(msg)) return 'Password needs to be at least six characters.';
  if (/not authorized/i.test(msg)) return 'This app cannot send email to that address yet. Email sending still needs to be set up in Supabase.';
  if (/email rate limit/i.test(msg)) return 'Too many emails were sent in the last hour. Try again later.';
  if (/rate limit|too many|429/i.test(msg)) return 'Too many attempts just now. Wait a minute and try again.';
  if (/signups? not allowed|disabled/i.test(msg)) return 'Sign-ups are disabled on this project — enable them in Supabase → Authentication → Sign In / Providers.';
  if (/relation .*dashboards.* does not exist|schema cache/i.test(msg)) return 'The database table is missing. Run supabase-setup.sql in your project\'s SQL editor.';
  if (/row-level security|permission denied|policy/i.test(msg)) return 'The security policies are not in place. Re-run supabase-setup.sql in your project.';
  if (/failed to fetch|networkerror|load failed/i.test(msg)) return 'Could not reach the server. Check your connection and try again.';
  if (/invalid api key|jwt/i.test(msg)) return 'That anon key was not accepted. Copy it again from Project Settings → API.';
  return msg || 'Something went wrong talking to the server.';
};

/**
 * A one-shot check of the things that actually go wrong during setup: is the
 * project reachable, does the table exist, and are the policies in place.
 */
export async function diagnose() {
  if (!cloudConfigured) return { ok: false, step: 'Keys', detail: configProblem };
  try {
    const { error } = await supabase.from(TABLE).select('user_id').limit(1);
    // Not signed in + RLS on is the healthy state here: it returns no rows, no error.
    if (error) return { ok: false, step: 'Database', detail: friendly(error.message) };
    return { ok: true, step: 'Everything', detail: `Reached ${url.replace('https://', '')} and found the table.` };
  } catch (err) {
    return { ok: false, step: 'Connection', detail: friendly(err.message) };
  }
}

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
