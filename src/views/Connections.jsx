import { useState } from 'react';
import Icon from '../components/Icon';
import {
  connectGoogle, connectSpotify, disconnect, googleClientId, refreshGoogle, refreshSpotify, spotifyClientId, spotifyRedirect, writeConnections,
} from '../lib/connect';
import { importGoodreads, importHealth, importIcs } from '../lib/importers';
import { useConnections } from '../lib/hooks';
import { useOverlay } from '../lib/overlay';
import { useStore } from '../lib/store';

export default function Connections() {
  const store = useStore();
  const { notify } = useOverlay();
  const conn = useConnections();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState({});

  const run = async (name, job) => {
    setBusy(name);
    setError((e) => ({ ...e, [name]: '' }));
    try { await job(); } catch (err) { setError((e) => ({ ...e, [name]: err.message })); }
    setBusy('');
  };

  const file = (name, accept, label, handle) => (
    <label className={`btn block${busy === name ? ' busy' : ''}`}>
      <Icon name="upload" size={16} /> {busy === name ? 'Reading…' : label}
      <input type="file" accept={accept} hidden disabled={Boolean(busy)} onChange={(e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (f) run(name, () => handle(f));
      }} />
    </label>
  );

  const google = (which) => {
    const c = conn[which];
    const live = c?.token && Date.now() < c.expiresAt;
    if (!googleClientId()) return <p className="muted small">Add your Google client ID below first.</p>;
    return live ? (
      <div className="pair">
        <button className="btn" disabled={Boolean(busy)} onClick={() => run(which, () => refreshGoogle(which))}><Icon name="refresh" size={16} /> Refresh</button>
        <button className="btn" onClick={() => disconnect(which)}>Disconnect</button>
      </div>
    ) : (
      <button className="btn primary block" disabled={Boolean(busy)} onClick={() => run(which, () => connectGoogle(which))}>{c ? 'Reconnect' : 'Connect'}</button>
    );
  };

  const status = (on, text) => <span className={`pill${on ? ' on' : ''}`}>{on ? text : 'Not connected'}</span>;
  const problem = (name) => error[name] && <p className="error" role="alert">{error[name]}</p>;

  const onSpotifyHere = window.location.hostname !== 'localhost';
  const spotifyOn = Boolean(conn.spotify?.token);

  return (
    <>
      <p className="muted">Sign-ins stay in this browser. Imported entries are saved with your other data.</p>

      <section className="card stack-s">
        <div className="split"><h2>Google Calendar</h2>{status(conn.calendar, `${conn.calendar?.items?.length ?? 0} events`)}</div>
        <p className="muted small">Read only. Your events show on Home and Calendar. Google asks you to reconnect after about an hour before new changes can be fetched.</p>
        {google('calendar')}
        {problem('calendar')}
      </section>

      <section className="card stack-s">
        <div className="split"><h2>Apple Calendar or Outlook</h2></div>
        <p className="muted small">Export a calendar as an .ics file, then import it here. Import again to update it.</p>
        {file('ics', '.ics,text/calendar', 'Import .ics file', async (f) => {
          const events = importIcs(await f.text());
          store.importRecords('events', events);
          notify('Calendar imported', { body: `${events.length} events` });
        })}
        {problem('ics')}
      </section>

      <section className="card stack-s">
        <div className="split"><h2>Gmail</h2>{status(conn.gmail, `${conn.gmail?.items?.length ?? 0} starred`)}</div>
        <p className="muted small">Reads only the subject and sender of starred emails, never the message text. They appear in Notifications, ready to turn into tasks.</p>
        {google('gmail')}
        {problem('gmail')}
      </section>

      <Setup title="Google client ID" done={Boolean(googleClientId())} value={conn.googleClientId ?? ''} placeholder="1234-abc.apps.googleusercontent.com"
        onSave={(v) => writeConnections({ googleClientId: v })}
        steps={['Open console.cloud.google.com and create a project.', 'Enable the Google Calendar API and the Gmail API.', 'Set up the consent screen and add yourself as a test user.', `Create an OAuth client of type “Web application” with ${window.location.origin} as an authorised JavaScript origin.`, 'Paste the client ID here.']} />

      <section className="card stack-s">
        <div className="split"><h2>Spotify</h2>{status(spotifyOn, `${conn.spotify?.episodes?.length ?? 0} saved episodes`)}</div>
        <p className="muted small">Your saved podcast episodes appear under Insights › Podcast, ready to log. Spotify requires the owner of the app key to have Premium.</p>
        {!onSpotifyHere && <p className="error">Spotify does not accept “localhost”. Open Buddy at http://127.0.0.1:{window.location.port} or at your https web address.</p>}
        {!spotifyClientId() ? <p className="muted small">Add your Spotify client ID below first.</p> : spotifyOn ? (
          <div className="pair">
            <button className="btn" disabled={Boolean(busy)} onClick={() => run('spotify', refreshSpotify)}><Icon name="refresh" size={16} /> Refresh</button>
            <button className="btn" onClick={() => disconnect('spotify')}>Disconnect</button>
          </div>
        ) : (
          <button className="btn primary block" disabled={!onSpotifyHere} onClick={() => run('spotify', connectSpotify)}>Connect</button>
        )}
        {problem('spotify')}
      </section>

      <Setup title="Spotify client ID" done={Boolean(spotifyClientId())} value={conn.spotifyClientId ?? ''} placeholder="32-character ID"
        onSave={(v) => writeConnections({ spotifyClientId: v })}
        steps={['Open developer.spotify.com/dashboard and create an app using the Web API.', `Add this redirect URI exactly: ${spotifyRedirect()}`, 'Under user management, add your Spotify account.', 'Paste the client ID here.']} />

      <section className="card stack-s">
        <div className="split"><h2>Apple Health</h2></div>
        <p className="muted small">Apple gives web apps no live connection, so you bring your data as a file. On iPhone: Health › your picture › Export All Health Data. Then choose the zip here. Buddy reads steps, weight, sleep and workouts from the last 90 days, on this device only.</p>
        {file('health', '.zip,.xml', 'Import Health export', async (f) => {
          const logs = await importHealth(f);
          store.importRecords('logs', logs);
          notify('Apple Health imported', { body: `${logs.length} entries`, mood: 'laughing' });
        })}
        {problem('health')}
      </section>

      <section className="card stack-s">
        <div className="split"><h2>Goodreads</h2></div>
        <p className="muted small">Goodreads closed its API. On goodreads.com (computer): My Books › Import and export › Export library. Then choose the CSV here.</p>
        {file('goodreads', '.csv,text/csv', 'Import library CSV', async (f) => {
          const { logs, current } = importGoodreads(await f.text());
          store.importRecords('logs', logs);
          store.setProfile({ currentlyReading: current });
          notify('Goodreads imported', { body: `${logs.length} finished books`, mood: 'laughing' });
        })}
        {problem('goodreads')}
      </section>
    </>
  );
}

function Setup({ title, done, value, placeholder, onSave, steps }) {
  const [draft, setDraft] = useState(value);
  return (
    <details className="card setup">
      <summary>{title} <span className={`pill${done ? ' on' : ''}`}>{done ? 'Saved' : 'Needed once'}</span></summary>
      <ol>{steps.map((s) => <li key={s}>{s}</li>)}</ol>
      <div className="add-row">
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={placeholder} aria-label={title} spellCheck="false" />
        <button type="button" className="btn small" onClick={() => onSave(draft.trim())}>Save</button>
      </div>
    </details>
  );
}
