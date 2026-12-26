import { useState } from 'react';
import Icon from '../components/Icon';
import { Page, Row, Section, Toggle, catVars } from '../components/ui';
import CityPicker from '../components/CityPicker';
import { Password, Pick, Text } from '../components/fields';
import { CATEGORIES, CAT } from '../data/categories';
import { changePassword, cloudConfigured, configProblem, diagnose, signOut } from '../lib/cloud';
import { todayISO } from '../lib/dates';
import { useOverlay } from '../lib/overlay';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { AuthForm } from './Auth';
import Connections from './Connections';

const SECTIONS = [
  ['profile', 'user', 'Profile', 'Name, photo, city', 'work'],
  ['notifications', 'bell', 'Notifications', 'Reminders and alerts', 'sport'],
  ['connections', 'link', 'Connections', 'Calendar, Gmail, Spotify, Health, Goodreads', 'health'],
  ['appearance', 'sun', 'Appearance', 'Light or dark', 'books'],
  ['hours', 'clock', 'Working hours', 'Used to find free time', 'food'],
  ['prefs', 'settings', 'Preferences', 'Units, week start, your categories', 'finance'],
  ['data', 'download', 'Data and export', 'Back up, import, sample data', 'social'],
  ['account', 'refresh', 'Account and sync', 'Use Buddy on phone and computer', 'home'],
];
const PAGES = { profile: ProfileSettings, notifications: NotificationSettings, connections: Connections, appearance: Appearance, hours: Hours, prefs: Preferences, data: Data, account: Account };

export default function Settings() {
  const { route, go } = useRoute();
  const found = SECTIONS.find((s) => s[0] === route.section);
  if (found) {
    const Body = PAGES[found[0]];
    return <Page tint="sky" back="settings" title={found[2]} wide><Body /></Page>;
  }
  return (
    <Page tint="sky" back="home" title="Settings" wide>
      <div className="card flush list">
        {SECTIONS.map(([id, icon, label, sub, cat]) => (
          <Row key={id} cat={cat} icon={icon} title={label} sub={sub} onClick={() => go('settings', { section: id })} />
        ))}
      </div>
    </Page>
  );
}

const shrink = (file) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = 240; c.height = 240;
    const side = Math.min(img.width, img.height);
    c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 240, 240);
    URL.revokeObjectURL(img.src);
    resolve(c.toDataURL('image/jpeg', 0.85));
  };
  img.onerror = () => reject(new Error('Could not read that picture.'));
  img.src = URL.createObjectURL(file);
});

function ProfileSettings() {
  const { profile, setProfile } = useStore();
  const { notify } = useOverlay();
  const [name, setName] = useState(profile.name);
  const [city, setCity] = useState(profile.city);
  const [place, setPlace] = useState(profile.place ?? null);
  const [search, setSearch] = useState('idle');
  const typed = city.trim();
  const chosen = place && place.name === typed ? place : null;
  // A new city has to come from the list, unless the list cannot be reached.
  const unpicked = Boolean(typed) && typed !== profile.city && !chosen && search !== 'offline';
  const save = (e) => {
    e.preventDefault();
    if (unpicked) return;
    setProfile({ name: name.trim(), city: typed, place: chosen });
    notify('Profile saved');
  };
  return (
    <form className="stack" onSubmit={save}>
      <div className="profile-head">
        <img className="avatar" src={profile.photo || '/mascot/happy.webp'} alt="" width="110" height="110" />
        <div className="row">
          <label className="btn small">Choose photo<input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files[0]; if (f) setProfile({ photo: await shrink(f) }); }} /></label>
          {profile.photo && <button type="button" className="btn small" onClick={() => setProfile({ photo: '' })}>Remove</button>}
        </div>
      </div>
      <Text label="Name" value={name} onChange={setName} autoComplete="given-name" />
      <p className="muted small">Home greets you with “Good morning{name.trim() ? `, ${name.trim()}` : ''}.”</p>
      <CityPicker value={city} picked={chosen} onChange={setCity} onState={setSearch} onPick={(p) => { setCity(p.name); setPlace(p); }} />
      <p className="muted small">What you type here is sent to open-meteo.com to find your city and its temperature. Leave it empty to turn weather off.</p>
      <button className="btn primary block" type="submit" disabled={unpicked}>Save</button>
      {unpicked && <p className="hint" role="status">Choose your city from the list.</p>}
    </form>
  );
}

const Switch = ({ label, sub, on, onChange }) => (
  <div className="switch-row"><span className="grow"><strong>{label}</strong>{sub && <small>{sub}</small>}</span><Toggle on={on} onChange={onChange} label={label} /></div>
);

function NotificationSettings() {
  const { profile, setProfile } = useStore();
  const supported = typeof Notification !== 'undefined';
  const [permission, setPermission] = useState(supported ? Notification.permission : 'unsupported');
  const flip = (key) => (value) => setProfile({ notify: { ...profile.notify, [key]: value } });
  return (
    <>
      <div className="card flush">
        <Switch label="Upcoming deadlines" sub="Listed in Notifications" on={profile.notify.deadlines} onChange={flip('deadlines')} />
        <Switch label="Missed tasks" sub="Anything overdue" on={profile.notify.missed} onChange={flip('missed')} />
        <Switch label="Scheduled reminders" sub="Events today and tomorrow" on={profile.notify.reminders} onChange={flip('reminders')} />
      </div>
      {permission === 'granted' ? <p className="muted">Reminder pop-ups are on. They appear while Buddy is open.</p>
        : permission === 'default' ? <button className="btn primary block" onClick={async () => setPermission(await Notification.requestPermission())}>Allow reminder pop-ups</button>
          : <p className="muted">{permission === 'denied' ? 'Pop-ups are blocked for this site in your browser.' : 'This browser cannot show pop-ups.'}</p>}
    </>
  );
}

function Appearance() {
  const { profile, setProfile } = useStore();
  return (
    <>
      <Pick label="Theme" required options={[['light', 'Light'], ['dark', 'Dark'], ['system', 'Match device']]} value={profile.theme} onChange={(theme) => setProfile({ theme })} />
      <div className="card flush">
        <Switch label="Compact rows" sub="Fit more on screen" on={profile.compactRows} onChange={(compactRows) => setProfile({ compactRows })} />
        <Switch label="Show category icons" on={profile.showIcons} onChange={(showIcons) => setProfile({ showIcons })} />
      </div>
      <Section title="Category colours">
        <div className="chips wrap">{CATEGORIES.map((c) => <span key={c.id} className="badge" style={catVars(c.id)}>{c.short || c.name}</span>)}</div>
      </Section>
    </>
  );
}

function Hours() {
  const { profile, setProfile } = useStore();
  const { notify } = useOverlay();
  const [h, setH] = useState(profile.hours);
  const set = (k) => (v) => setH((x) => ({ ...x, [k]: v }));
  const days = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); setProfile({ hours: h }); notify('Working hours saved'); }}>
      <div className="field"><span>Working days</span>
        <div className="chips wrap">{days.map(([n, label]) => <button type="button" key={n} aria-pressed={h.days.includes(n)} onClick={() => set('days')(h.days.includes(n) ? h.days.filter((d) => d !== n) : [...h.days, n])}>{label}</button>)}</div>
      </div>
      <div className="pair"><Text label="Start" type="time" value={h.start} onChange={set('start')} /><Text label="End" type="time" value={h.end} onChange={set('end')} /></div>
      <div className="pair"><Text label="Lunch from" type="time" value={h.lunchStart} onChange={set('lunchStart')} /><Text label="Lunch to" type="time" value={h.lunchEnd} onChange={set('lunchEnd')} /></div>
      <button className="btn primary block" type="submit">Save</button>
    </form>
  );
}

function Preferences() {
  const { profile, setProfile, categories } = useStore();
  const { open } = useOverlay();
  const bind = (key) => ({ required: true, value: profile[key], onChange: (v) => setProfile({ [key]: v }) });
  const flip = (id) => {
    const list = profile.categories.includes(id) ? profile.categories.filter((c) => c !== id) : [...profile.categories, id];
    if (list.length) setProfile({ categories: list });
  };
  return (
    <>
      <Pick label="Week starts on" options={[[1, 'Monday'], [0, 'Sunday']]} {...bind('weekStartsOn')} />
      <Pick label="Weight" options={[['kg', 'kg'], ['lb', 'lb']]} {...bind('weightUnit')} />
      <Pick label="Currency" options={[['€', '€'], ['$', '$'], ['£', '£']]} {...bind('currency')} />
      <Pick label="Time format" options={[['24', '24 h'], ['12', '12 h']]} {...bind('timeFormat')} />
      <div className="field"><span>What you track</span>
        <div className="chips wrap">{CATEGORIES.filter((c) => !c.custom).map((c) => <button type="button" key={c.id} className="coloured" style={catVars(c.id)} aria-pressed={profile.categories.includes(c.id)} onClick={() => flip(c.id)}>{c.short || c.name}</button>)}</div>
      </div>
      <Section title="Your own categories">
        {categories.length > 0 && (
          <div className="card flush list">
            {categories.map((c) => <Row key={c.id} cat={c.id} title={c.name} sub={c.archived ? 'Removed. Tap to bring it back.' : 'Tap to edit'} onClick={() => open('category', { id: c.id })} />)}
          </div>
        )}
        <button className="btn block" onClick={() => open('category')}>New category</button>
      </Section>
    </>
  );
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// A leading = + - @ would run as a formula when the file is opened in a spreadsheet.
const cell = (v) => `"${String(v ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;

function Data() {
  const store = useStore();
  const { open, notify } = useOverlay();
  const { go } = useRoute();

  const csv = () => {
    const rows = [['type', 'date', 'time', 'category', 'title', 'value', 'details', 'note'],
      ...store.logs.map((l) => ['log', l.date, l.time, CAT[l.cat]?.name, l.title, CAT[l.cat]?.value(l.data, store.profile), JSON.stringify(l.data), l.note]),
      ...store.tasks.map((t) => ['task', t.date, t.time, CAT[t.cat]?.name, t.title, t.done ? 'done' : '', t.desc, t.notes]),
      ...store.events.map((e) => ['event', e.date, e.start, CAT[e.cat]?.name, e.title, '', e.location, e.notes]),
      ...store.notes.map((n) => ['note', n.date, n.time, '', 'Note', n.mood, n.tags, n.text])];
    download(`buddy-${todayISO()}.csv`, rows.map((r) => r.map(cell).join(',')).join('\r\n'), 'text/csv');
    notify('Exported', { body: 'Check your downloads.' });
  };
  const backup = () => {
    const { demo, ...data } = store.state;
    download(`buddy-backup-${todayISO()}.json`, JSON.stringify(data), 'application/json');
    notify('Backup saved', { body: 'Check your downloads.' });
  };

  return (
    <>
      <button className="btn block" onClick={csv}><Icon name="download" size={16} /> Export CSV</button>
      <button className="btn block" onClick={backup}><Icon name="download" size={16} /> Full JSON backup</button>
      <label className="btn block"><Icon name="upload" size={16} /> Import backup file
        <input type="file" accept=".json,application/json" hidden onChange={async (e) => {
          const f = e.target.files[0];
          e.target.value = '';
          if (!f) return;
          try { store.importBackup(await f.text()); notify('Backup imported'); } catch (err) { notify('Could not import', { body: err.message, mood: 'confused' }); }
        }} />
      </label>
      <button className="btn block" onClick={() => go('settings', { section: 'account' })}>Sync across devices</button>
      <Section title="Sample data">
        <div className="card stack-s">
          <p className="muted">{store.isDemo ? 'You are looking at sample data. Your own data is set aside.' : 'Fill the app with a month of examples to try it or take screenshots. Your own data is set aside and comes back when you leave. Sample data is never synced.'}</p>
          <button className="btn block" onClick={() => { store.isDemo ? store.leaveSample() : store.loadSample(); go('home'); }}>{store.isDemo ? 'Leave sample data' : 'Show sample data'}</button>
        </div>
      </Section>
      {!store.isDemo && (
        <button className="btn danger-line block" onClick={() => open('confirm', {
          title: 'Erase all data?', label: 'Erase everything', body: 'Every entry, task, event and goal is removed here and on your synced devices. Export a backup first if you might want it.',
          onConfirm: () => { store.resetAll(); notify('All data erased', { mood: 'crying' }); },
        })}>Erase all my data</button>
      )}
    </>
  );
}

function Account() {
  const { sync, syncNow } = useStore();
  const { open, notify } = useOverlay();
  const { go } = useRoute();
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({});
  const [check, setCheck] = useState(null);

  if (!cloudConfigured) {
    return (
      <div className="card stack-s">
        <h2>This device only</h2>
        <p className="muted">Your data is stored in this browser. Sync is not switched on for this copy of the app.</p>
        <p className="error">{configProblem}</p>
        <p className="muted small">To switch it on, follow SETUP.md: a free Supabase project, then its URL and public key in the environment settings, then rebuild.</p>
      </div>
    );
  }

  if (sync.user) {
    return (
      <>
        <div className="card stack-s">
          <p>Signed in as <strong>{sync.user.email}</strong></p>
          <p className="muted small">Everything you add is saved to your account by itself.</p>
          <p className="muted">{sync.status === 'syncing' ? 'Syncing…' : sync.message || 'Waiting for changes'}</p>
          <button className="btn block" disabled={sync.status === 'syncing'} onClick={syncNow}><Icon name="refresh" size={16} /> Sync now</button>
        </div>
        <form className="card stack-s" onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true); setMessage({});
          try { await changePassword(next); setNext(''); setMessage({ ok: 'Password changed.' }); } catch (err) { setMessage({ error: err.message }); }
          setBusy(false);
        }}>
          <Password label="New password" autoComplete="new-password" minLength={6} value={next} onChange={setNext} />
          <button className="btn block" disabled={busy || next.length < 6}>Change password</button>
          {message.error && <p className="error" role="alert">{message.error}</p>}
          {message.ok && <p className="ok">{message.ok}</p>}
        </form>
        <button className="btn danger-line block" onClick={() => open('confirm', {
          title: 'Sign out?', label: 'Sign out', body: 'Your entries stay saved. Sign in again to see them.',
          onConfirm: async () => {
            await syncNow();
            try { await signOut(); go('home', {}, { replace: true }); }
            catch (err) { notify('Could not sign out', { body: err.message, mood: 'confused' }); }
          },
        })}>Sign out</button>
      </>
    );
  }

  return (
    <>
      <p className="muted">{sync.remembered
        ? 'You are signed in on this device, but the server has not answered yet. Your entries are safe here. If this does not clear, sign in again.'
        : 'Sign in and everything saves to your account by itself, on every device.'}</p>
      <AuthForm />
      <button className="link" onClick={async () => setCheck(await diagnose())}>Test the connection</button>
      {check && <p className={check.ok ? 'ok' : 'error'}>{check.step}: {check.detail}</p>}
    </>
  );
}
