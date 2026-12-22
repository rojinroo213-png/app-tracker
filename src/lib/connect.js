/**
 * Connections to other apps.
 *
 * Sign-in tokens and anything read live from Google or Spotify stay in this
 * browser only. They are never part of the synced document.
 */
const KEY = 'buddy:connections';
const env = import.meta.env;

export function readConnections() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; }
}
export function writeConnections(patch) {
  const next = { ...readConnections(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new Event('buddy:connections'));
  return next;
}

export const googleClientId = () => readConnections().googleClientId || env.VITE_GOOGLE_CLIENT_ID || '';
export const spotifyClientId = () => readConnections().spotifyClientId || env.VITE_SPOTIFY_CLIENT_ID || '';

/* ---------------------------------------------------------------- Google */

export const GOOGLE_SCOPES = {
  calendar: 'https://www.googleapis.com/auth/calendar.events.readonly',
  gmail: 'https://www.googleapis.com/auth/gmail.metadata', // subjects and senders only, never the message text
};

let gsi;
const loadGoogle = () => {
  gsi ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = resolve;
    s.onerror = () => { gsi = null; reject(new Error('Could not load Google sign-in. Check your connection.')); };
    document.head.appendChild(s);
  });
  return gsi;
};

async function googleToken(scope) {
  await loadGoogle();
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: googleClientId(),
      scope,
      callback: (r) => (r.error ? reject(new Error(r.error_description || r.error)) : resolve(r)),
      error_callback: (e) => reject(new Error(e.type === 'popup_closed' ? 'Sign-in window was closed.' : 'Google sign-in did not open. Allow pop-ups and try again.')),
    });
    client.requestAccessToken();
  });
}

const api = async (url, token, init) => {
  const res = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, ...init?.headers } });
  if (res.status === 204) return null;
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error?.message || `Request failed (${res.status})`);
  return body;
};

const pad = (n) => String(n).padStart(2, '0');
const localParts = (d) => ({ date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` });

export async function connectGoogle(which) {
  const r = await googleToken(GOOGLE_SCOPES[which]);
  const expiresAt = Date.now() + Number(r.expires_in) * 1000;
  writeConnections({ [which]: { token: r.access_token, expiresAt, items: [] } });
  await refreshGoogle(which);
}

export async function refreshGoogle(which) {
  const c = readConnections()[which];
  if (!c?.token || Date.now() > c.expiresAt) return false; // needs a tap on "Reconnect"
  let items;
  if (which === 'calendar') {
    const from = new Date(Date.now() - 31 * 86400000).toISOString();
    const to = new Date(Date.now() + 120 * 86400000).toISOString();
    const data = await api(`https://www.googleapis.com/calendar/v3/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=500&timeMin=${from}&timeMax=${to}`, c.token);
    items = (data.items ?? []).filter((e) => e.status !== 'cancelled').map((e) => {
      const start = e.start.dateTime ? localParts(new Date(e.start.dateTime)) : { date: e.start.date, time: '' };
      const end = e.end?.dateTime ? localParts(new Date(e.end.dateTime)).time : '';
      return { id: `g_${e.id}`, title: e.summary || 'Busy', date: start.date, start: start.time, end, location: e.location ?? '', source: 'Google Calendar' };
    });
  } else {
    const base = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
    const list = await api(`${base}?labelIds=STARRED&maxResults=12`, c.token);
    items = await Promise.all((list.messages ?? []).map(async (m) => {
      const msg = await api(`${base}/${m.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`, c.token);
      const header = (n) => msg.payload.headers.find((h) => h.name === n)?.value ?? '';
      return { id: m.id, subject: header('Subject') || '(no subject)', from: header('From').replace(/<.*>/, '').replace(/"/g, '').trim() };
    }));
  }
  writeConnections({ [which]: { ...c, items, at: Date.now() } });
  return true;
}

/* --------------------------------------------------------------- Spotify */

export const spotifyRedirect = () => `${window.location.origin}/`;

const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export async function connectSpotify() {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(64)));
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  sessionStorage.setItem('buddy:spotify', JSON.stringify({ verifier, state }));
  window.location.assign(`https://accounts.spotify.com/authorize?${new URLSearchParams({
    response_type: 'code', client_id: spotifyClientId(), redirect_uri: spotifyRedirect(),
    scope: 'user-library-read user-read-recently-played user-read-playback-position',
    code_challenge_method: 'S256', code_challenge: challenge, state,
  })}`);
}

const spotifyTokens = async (params) => {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: spotifyClientId(), ...params }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error_description || 'Spotify sign-in failed.');
  return body;
};

/** Finishes the sign-in when Spotify sends the browser back to the app. */
export async function finishSpotify() {
  const q = new URLSearchParams(window.location.search);
  const saved = sessionStorage.getItem('buddy:spotify');
  if (!saved || (!q.get('code') && !q.get('error'))) return false;
  const { verifier, state } = JSON.parse(saved);
  sessionStorage.removeItem('buddy:spotify');
  window.history.replaceState(null, '', window.location.pathname);
  if (q.get('state') !== state || !q.get('code')) return true;
  const t = await spotifyTokens({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: spotifyRedirect(), code_verifier: verifier });
  writeConnections({ spotify: { token: t.access_token, refresh: t.refresh_token, expiresAt: Date.now() + t.expires_in * 1000 } });
  await refreshSpotify();
  return true;
}

export async function refreshSpotify() {
  let c = readConnections().spotify;
  if (!c?.token) return false;
  if (Date.now() > c.expiresAt - 30000) {
    const t = await spotifyTokens({ grant_type: 'refresh_token', refresh_token: c.refresh });
    c = { ...c, token: t.access_token, refresh: t.refresh_token || c.refresh, expiresAt: Date.now() + t.expires_in * 1000 };
  }
  const get = (path) => api(`https://api.spotify.com/v1${path}`, c.token);
  const [episodes, played] = await Promise.all([
    get('/me/episodes?limit=20').catch(() => ({ items: [] })),
    get('/me/player/recently-played?limit=10').catch(() => ({ items: [] })),
  ]);
  writeConnections({
    spotify: {
      ...c,
      at: Date.now(),
      episodes: (episodes.items ?? []).filter((i) => i.episode).map(({ episode: e }) => ({
        id: e.id, name: e.name, show: e.show?.name ?? '', minutes: Math.round(e.duration_ms / 60000),
        finished: Boolean(e.resume_point?.fully_played),
      })),
      tracks: (played.items ?? []).map((i) => ({ id: i.track.id + i.played_at, name: i.track.name, artist: i.track.artists.map((a) => a.name).join(', ') })),
    },
  });
  return true;
}

export const disconnect = (which) => writeConnections({ [which]: null });
