import { useRef, useState } from 'react';
import Icon from '../components/Icon';
import SyncPanel from '../components/SyncPanel';
import { Card, DateInput, Empty, Field, Modal, NumberInput, Select, StatTile, TextInput } from '../components/ui';
import { AREAS, AREA_BY_ID } from '../data/areas';
import { FREQUENCIES, KINDS, PURPOSES, TEMPLATES } from '../data/taxonomy';
import { formatDay } from '../lib/dates';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { useTheme } from '../lib/theme';
import { entriesFor } from '../lib/trackers';
import { CustomTrackerDialog } from './Explore';

/**
 * PROFILE — you, your trackers, and the system around them.
 *
 * "My trackers" is grouped by *frequency* rather than by area, because that is how
 * the collection is actually operated day to day: categories describe the world,
 * trackers describe your world.
 */
export default function Profile() {
  const [tab, setTab] = useState('trackers');
  return (
    <>
      <div className="pill-row">
        {[['trackers', 'My trackers'], ['profile', 'My profile'], ['areas', 'Life areas'], ['catalogue', 'Tracker catalogue'], ['data', 'Sync & data']].map(([id, label]) => (
          <button key={id} className="pill" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === 'trackers' && <MyTrackers />}
      {tab === 'profile' && <MyProfile />}
      {tab === 'areas' && <AreaSettings />}
      {tab === 'catalogue' && <Catalogue />}
      {tab === 'data' && <DataSettings />}
    </>
  );
}

/* ------------------------------------------------------------ my trackers */

function MyTrackers() {
  const store = useStore();
  const { go } = useRoute();
  const [creating, setCreating] = useState(false);

  const order = Object.entries(FREQUENCIES).sort((a, b) => a[1].order - b[1].order);
  const archived = store.trackers.filter((t) => t.archived);

  return (
    <>
      <div className="row">
        <p className="small muted" style={{ margin: 0, maxWidth: '58ch' }}>
          Grouped by how often you log them — the view you actually operate. Anything marked <strong>planned</strong>
          is counted on your daily page; everything else stays available without ever nagging.
        </p>
        <button className="btn btn--primary" style={{ marginLeft: 'auto' }} onClick={() => setCreating(true)}>
          <Icon name="plus" size={15} /> Create a tracker
        </button>
      </div>

      {order.map(([freq, meta]) => {
        const list = store.liveTrackers.filter((t) => t.frequency === freq);
        if (!list.length) return null;
        return (
          <Card key={freq} title={meta.label} sub={meta.blurb}>
            <div>
              {list.map((t) => (
                <div className="tracker-row" key={t.id}>
                  <Icon name={AREA_BY_ID[t.areaId]?.icon ?? 'state'} size={16} />
                  <button className="tracker-row__main link-plain" onClick={() => go({ view: 'tracker', trackerId: t.id })}>
                    <span className="tracker-row__name">{t.name}</span>
                    <span className="tracker-row__meta">
                      {AREA_BY_ID[t.areaId]?.name} · {KINDS[t.kind].label} · {PURPOSES[t.purpose]?.label ?? t.purpose}
                    </span>
                  </button>
                  <span className="tracker-row__value">{entriesFor(t.id, store.entries).length} entries</span>
                  <label className="switch" title="Count on the daily page">
                    <input type="checkbox" checked={Boolean(t.required)} onChange={(e) => store.updateTracker(t.id, { required: e.target.checked })} />
                    <span className="switch__track" />
                    <span className="small muted">{t.required ? 'Planned' : 'Optional'}</span>
                  </label>
                </div>
              ))}
            </div>
          </Card>
        );
      })}

      {!store.liveTrackers.length && <Empty>No trackers yet. Create one, or pick from the catalogue in Explore.</Empty>}

      {archived.length > 0 && (
        <Card title="Archived" sub="Kept for their history — switch the area back on to use them again">
          <div>
            {archived.map((t) => (
              <div className="tracker-row" key={t.id}>
                <Icon name="archive" size={15} />
                <div className="tracker-row__main">
                  <p className="tracker-row__name">{t.name}</p>
                  <p className="tracker-row__meta">{AREA_BY_ID[t.areaId]?.name}</p>
                </div>
                <button className="btn btn--sm" onClick={() => store.updateTracker(t.id, { archived: false })}>Restore</button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {creating && <CustomTrackerDialog onClose={() => setCreating(false)} />}
    </>
  );
}

/* ------------------------------------------------------------- my profile */

function MyProfile() {
  const store = useStore();
  const p = store.profile;
  const set = (k, v) => store.setProfile({ [k]: v });

  return (
    <>
      <Card title="Basics" sub="Only what changes how the app works">
        <div className="form-grid">
          <Field label="Name"><TextInput value={p.name ?? ''} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Date of birth"><DateInput value={p.dob ?? ''} onChange={(e) => set('dob', e.target.value)} /></Field>
          <Field label="Location"><TextInput value={p.location ?? ''} onChange={(e) => set('location', e.target.value)} /></Field>
          <Field label="Units">
            <Select value={p.units ?? 'metric'} onChange={(e) => set('units', e.target.value)}
              options={[{ value: 'metric', label: 'Metric — kg, km' }, { value: 'imperial', label: 'Imperial — lb, mi' }]} />
          </Field>
          <Field label="Currency symbol"><TextInput value={p.currency ?? '€'} maxLength={3} onChange={(e) => set('currency', e.target.value)} /></Field>
          <Field label={`Height (${p.units === 'imperial' ? 'in' : 'cm'})`}><NumberInput value={p.height ?? ''} onChange={(e) => set('height', e.target.value)} /></Field>
        </div>
      </Card>

      <Card title="Life context" sub="Background, never required — it only shapes which trackers get suggested">
        <div className="form-grid">
          <Field label="Employment">
            <Select value={p.employment ?? ''} onChange={(e) => set('employment', e.target.value)}
              options={['', 'Employed', 'Self-employed', 'Freelancing', 'Studying', 'Looking', 'Between things'].map((v) => ({ value: v, label: v || 'Prefer not to say' }))} />
          </Field>
          <Field label="Relationship">
            <Select value={p.relationship ?? ''} onChange={(e) => set('relationship', e.target.value)}
              options={['', 'Single', 'Dating', 'In a relationship', 'Married', 'It is complicated'].map((v) => ({ value: v, label: v || 'Prefer not to say' }))} />
          </Field>
          <Field label="Living situation">
            <Select value={p.living ?? ''} onChange={(e) => set('living', e.target.value)}
              options={['', 'Alone', 'With partner', 'With family', 'Flatshare'].map((v) => ({ value: v, label: v || 'Prefer not to say' }))} />
          </Field>
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          These are states, not measurements: they describe what is true now rather than something you log each day.
          Change one whenever it changes.
        </p>
      </Card>

      <Appearance />
      <Preferences />
      <SetupControls />
    </>
  );
}

/* ------------------------------------------------------------- appearance */

function Appearance() {
  const { mode, setMode, theme } = useTheme();
  return (
    <Card title="Appearance" sub="How the app looks on this device">
      <div>
        <p className="field__label" style={{ marginBottom: 6 }}>Theme</p>
        <div className="pill-row">
          {[['system', 'Follow device'], ['light', 'Light'], ['dark', 'Dark']].map(([v, label]) => (
            <button key={v} className="pill" aria-pressed={mode === v} onClick={() => setMode(v)}>{label}</button>
          ))}
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          {mode === 'system'
            ? `Following your device, which is currently ${theme}. Changes with your system setting, including at sunset if you use that.`
            : `Fixed to ${mode}, whatever your device does.`}
        </p>
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        Theme is per device — your phone can be dark while your computer is light.
      </p>
    </Card>
  );
}

/* ------------------------------------------------------------ preferences */

function Preferences() {
  const store = useStore();
  const p = store.profile;
  const set = (k, v) => store.setProfile({ [k]: v });

  return (
    <Card title="Preferences" sub="How the app behaves">
      <div>
        <p className="field__label" style={{ marginBottom: 6 }}>Weeks start on</p>
        <div className="pill-row">
          {[[1, 'Monday'], [0, 'Sunday']].map(([v, label]) => (
            <button key={v} className="pill" aria-pressed={(p.weekStartsOn ?? 1) === v} onClick={() => set('weekStartsOn', v)}>
              {label}
            </button>
          ))}
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          Changes every weekly total, the weekly review, and the day-of-week charts. Nothing you logged moves —
          only how the days are grouped.
        </p>
      </div>

      <div>
        <p className="field__label" style={{ marginBottom: 6 }}>Open the app on</p>
        <div className="pill-row">
          {[['today', 'Today'], ['overview', 'Explore'], ['goals', 'Goals'], ['insights', 'Insights']].map(([v, label]) => (
            <button key={v} className="pill" aria-pressed={(p.openView ?? 'today') === (v === 'overview' ? 'explore' : v)}
              onClick={() => set('openView', v === 'overview' ? 'explore' : v)}>
              {label}
            </button>
          ))}
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>Takes effect next time the app starts.</p>
      </div>

      <label className="switch">
        <input type="checkbox" checked={Boolean(p.showNotDue)} onChange={(e) => set('showNotDue', e.target.checked)} />
        <span className="switch__track" />
        <span className="small">Show trackers that aren't due on Today</span>
      </label>
      <p className="small muted" style={{ margin: 0 }}>
        Off by default so the daily page stays short. Turn it on if you would rather see everything at once.
      </p>
    </Card>
  );
}

/* ----------------------------------------------------------------- setup */

function SetupControls() {
  const store = useStore();
  const [confirm, setConfirm] = useState(null);

  const actions = [
    {
      id: 'rerun',
      label: 'Run setup again',
      icon: 'refresh',
      blurb: 'Walk through onboarding again to pick different areas and trackers. Nothing you have logged is touched.',
      body: 'You will go back through the setup questions. Your existing trackers, entries and goals stay exactly as they are — anything you choose is added alongside them.',
      run: store.rerunSetup,
      danger: false,
    },
    {
      id: 'fresh',
      label: 'Start a fresh record',
      icon: 'trash',
      blurb: 'Clear everything and set up from scratch, keeping your theme, units and currency.',
      body: 'This deletes every tracker, entry and goal, then takes you back to setup. Your appearance and preference settings are kept. Export first if you might want any of it back.',
      run: store.startFresh,
      danger: true,
    },
  ];

  return (
    <>
      <Card title="Setup" sub="Change your mind about what you are tracking">
        <div>
          {actions.map((a) => (
            <div className="tracker-row" key={a.id}>
              <Icon name={a.icon} size={16} />
              <div className="tracker-row__main">
                <p className="tracker-row__name">{a.label}</p>
                <p className="tracker-row__meta">{a.blurb}</p>
              </div>
              <button className={`btn btn--sm${a.danger ? ' btn--danger' : ''}`} onClick={() => setConfirm(a)}>
                {a.danger ? 'Clear' : 'Run'}
              </button>
            </div>
          ))}
        </div>
      </Card>

      {confirm && (
        <Modal
          title={confirm.label}
          onClose={() => setConfirm(null)}
          footer={
            <>
              <button className="btn" onClick={() => setConfirm(null)}>Cancel</button>
              <button className={`btn ${confirm.danger ? 'btn--danger' : 'btn--primary'}`}
                onClick={() => { confirm.run(); setConfirm(null); }}>
                {confirm.label}
              </button>
            </>
          }
        >
          <p className="small" style={{ margin: 0 }}>{confirm.body}</p>
        </Modal>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ areas */

function AreaSettings() {
  const store = useStore();
  return (
    <>
      <p className="small muted" style={{ margin: 0, maxWidth: '60ch' }}>
        Switching an area off hides it and archives its trackers. Nothing you logged is ever deleted by this —
        turn the area back on and the history is exactly where you left it.
      </p>
      <Card>
        <div>
          {AREAS.map((a) => {
            const on = Boolean(store.areas[a.id]);
            const count = store.trackers.filter((t) => t.areaId === a.id && !t.archived).length;
            return (
              <div className="tracker-row" key={a.id}>
                <Icon name={a.icon} size={17} />
                <div className="tracker-row__main">
                  <p className="tracker-row__name">{a.name}</p>
                  <p className="tracker-row__meta">{on ? `${count} active trackers` : a.blurb}</p>
                </div>
                <label className="switch">
                  <input type="checkbox" checked={on} onChange={(e) => (e.target.checked ? store.activateArea(a.id) : store.deactivateArea(a.id))} />
                  <span className="switch__track" />
                  <span className="small muted">{on ? 'On' : 'Off'}</span>
                </label>
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}

/* -------------------------------------------------------------- catalogue */

/** The Tracker Taxonomy Matrix, rendered from the same data the app builds from. */
function Catalogue() {
  const [areaId, setAreaId] = useState('all');
  const rows = TEMPLATES.filter((t) => areaId === 'all' || t.areaId === areaId);

  return (
    <>
      <div className="row">
        <p className="small muted" style={{ margin: 0, maxWidth: '56ch' }}>
          Every tracker the app knows how to build, with its data type, frequency and what sort of thing it records.
          This is the taxonomy the whole product is generated from — {TEMPLATES.length} trackers across {AREAS.length} areas.
        </p>
        <div style={{ marginLeft: 'auto', minWidth: 200 }}>
          <Select value={areaId} onChange={(e) => setAreaId(e.target.value)}
            options={[{ value: 'all', label: 'All areas' }, ...AREAS.map((a) => ({ value: a.id, label: a.name }))]} />
        </div>
      </div>

      <div className="tiles">
        <StatTile label="Trackers" value={TEMPLATES.length} foot="In the catalogue" />
        <StatTile label="Life areas" value={AREAS.length} />
        <StatTile label="Measurements" value={TEMPLATES.filter((t) => t.kind === 'measurement').length} foot="Values you had" />
        <StatTile label="Activities" value={TEMPLATES.filter((t) => t.kind === 'activity').length} foot="Things you did" />
        <StatTile label="Events" value={TEMPLATES.filter((t) => t.kind === 'event').length} foot="Things that happened" />
        <StatTile label="States" value={TEMPLATES.filter((t) => t.kind === 'state').length} foot="What is true now" />
      </div>

      <Card title="Tracker taxonomy matrix">
        <div className="table-wrap">
          <table className="table matrix">
            <thead>
              <tr>
                <th scope="col">Life area</th>
                <th scope="col">Sub-area</th>
                <th scope="col">Tracker</th>
                <th scope="col">Data type</th>
                <th scope="col">Frequency</th>
                <th scope="col">Kind</th>
                <th scope="col">Goal possible</th>
                <th scope="col">Source</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td>{AREA_BY_ID[t.areaId].name}</td>
                  <td>{t.subArea}</td>
                  <td>{t.name}</td>
                  <td>{t.fields.map((f) => f.type).join(' + ')}</td>
                  <td>{FREQUENCIES[t.frequency].label}</td>
                  <td>{KINDS[t.kind].label}</td>
                  <td>{t.goals.length ? 'Yes' : 'No'}</td>
                  <td>{t.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

/* ------------------------------------------------------------------- data */

function DataSettings() {
  const store = useStore();
  const fileRef = useRef(null);
  const [message, setMessage] = useState(null);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({
      version: 3, profile: store.profile, areas: store.areas, trackers: store.trackers, entries: store.entries, goals: store.goals,
    }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `life-dashboard-${store.today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importJson = async (file) => {
    try {
      store.importState(await file.text());
      setMessage({ tone: 'good', text: 'Imported. Everything has been rebuilt from the file.' });
    } catch (err) {
      setMessage({ tone: 'critical', text: err.message || 'That file could not be read.' });
    }
  };

  const confirmThen = (fn, text) => () => { if (window.confirm(text)) { fn(); setMessage({ tone: 'good', text: 'Done.' }); } };

  return (
    <>
      <SyncPanel />

      <Card title="Export and import" sub="Your data in a file you own, whether or not sync is on">
        <p className="small muted" style={{ margin: 0 }}>
          The working copy always lives in this browser's storage, which means clearing your browser data
          would take it with it. An export is a plain JSON file — a backup you keep, and a way to move
          everything to another device by hand.
        </p>
        <div className="row">
          <button className="btn" onClick={exportJson}><Icon name="download" size={15} /> Export everything</button>
          <button className="btn" onClick={() => fileRef.current?.click()}><Icon name="upload" size={15} /> Import a file</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
        </div>
        <p className="small muted" style={{ margin: 0 }}>
          {store.entries.length.toLocaleString('en-GB')} entries · {store.trackers.length} trackers · {store.goals.length} goals
          {store.demo ? ' · currently showing the sample year' : ''}
        </p>
      </Card>

      <Card title="Starting over" sub="Both of these are permanent">
        <div className="row">
          <button className="btn btn--danger" onClick={confirmThen(store.clearEntries, 'Delete every entry but keep your trackers and goals?')}>
            <Icon name="trash" size={15} /> Clear all entries
          </button>
          <button className="btn btn--danger" onClick={confirmThen(store.resetAll, 'Erase everything and start onboarding again? This cannot be undone.')}>
            <Icon name="refresh" size={15} /> Erase everything and start over
          </button>
          <button className="btn" onClick={confirmThen(store.loadDemo, 'Replace everything with the sample year?')}>
            <Icon name="sparkle" size={15} /> Load the sample year
          </button>
        </div>
        {message && <p className={`small status--${message.tone}`} style={{ margin: 0 }}>{message.text}</p>}
      </Card>

      <Card title="Since" sub="When this record begins">
        <p className="small muted" style={{ margin: 0 }}>
          Started {formatDay(store.createdAt ?? store.today, true)}
          {store.entries.length > 0 && ` · first entry ${formatDay(store.entries[0].date, true)}`}
        </p>
      </Card>
    </>
  );
}
