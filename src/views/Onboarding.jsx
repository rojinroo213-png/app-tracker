import { useMemo, useState } from 'react';
import Icon from '../components/Icon';
import { TrackerForm } from '../components/TrackerFields';
import { Card, DateInput, Field, NumberInput, Select, TextInput } from '../components/ui';
import { AREAS, SUGGESTED_AREAS } from '../data/areas';
import { FREQUENCIES, PURPOSES, TEMPLATE_BY_ID, templatesForArea } from '../data/taxonomy';
import { absoluteDayAt, todayISO, weekdayNames } from '../lib/dates';
import { useStore } from '../lib/store';
import { blankValues } from '../lib/trackers';

/**
 * Onboarding answers one question — *what do you want this app to help you
 * understand about your life?* — and never asks for anything that doesn't change
 * what the product can do. Every stage after Welcome is skippable, and the whole
 * thing can be left at any point via "Set this up later".
 */

const STEPS = [
  { id: 'welcome', label: 'Welcome' },
  { id: 'baseline', label: 'About you' },
  { id: 'areas', label: 'Life areas' },
  { id: 'trackers', label: 'What to track' },
  { id: 'schedule', label: 'How often' },
  { id: 'goals', label: 'Goals' },
  { id: 'first', label: 'First log' },
];

export default function Onboarding() {
  const store = useStore();
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState({
    name: '', dob: '', location: '', units: 'metric', currency: '€',
    height: '', employment: '', relationship: '', living: '',
  });
  const [areaIds, setAreaIds] = useState([]);
  const [picked, setPicked] = useState({});          // templateId → { frequency, required, purpose }
  const [goals, setGoals] = useState({});            // templateId → { type, target }
  const [firstLog, setFirstLog] = useState({});      // templateId → values

  const current = STEPS[step];
  const pickedIds = Object.keys(picked);

  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const prev = () => setStep((s) => Math.max(0, s - 1));

  const toggleArea = (id) =>
    setAreaIds((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));

  const toggleTracker = (t) =>
    setPicked((p) => {
      if (p[t.id]) { const { [t.id]: _drop, ...rest } = p; return rest; }
      return { ...p, [t.id]: { frequency: t.frequency, required: t.frequency === 'daily', purpose: t.purpose } };
    });

  const finish = () => {
    store.completeOnboarding({
      profile,
      areaIds: areaIds.length ? areaIds : [...new Set(pickedIds.map((id) => TEMPLATE_BY_ID[id].areaId))],
      trackers: pickedIds.map((id) => ({ templateId: id, ...picked[id], daysOfWeek: picked[id].daysOfWeek ?? [] })),
      goals: Object.entries(goals)
        .filter(([, g]) => g.type && Number(g.target) > 0)
        .map(([templateId, g]) => ({
          templateId,
          field: TEMPLATE_BY_ID[templateId].primary,
          type: g.type,
          title: g.title || `${TEMPLATE_BY_ID[templateId].name} goal`,
          target: Number(g.target),
          baseline: g.baseline === '' ? undefined : Number(g.baseline),
          per: 'week',
          direction: 'above',
          startDate: todayISO(),
          deadline: `${todayISO().slice(0, 4)}-12-31`,
        })),
      firstLog,
    });
  };

  return (
    <div className="onboard">
      <div className="onboard__bar"><span style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} /></div>

      <div className="onboard__body">
        <p className="onboard__step">Step {step + 1} of {STEPS.length} · {current.label}</p>

        {current.id === 'welcome' && <Welcome onDemo={store.loadDemo} />}
        {current.id === 'baseline' && <Baseline profile={profile} setProfile={setProfile} />}
        {current.id === 'areas' && <AreaPicker areaIds={areaIds} toggle={toggleArea} />}
        {current.id === 'trackers' && <TrackerPicker areaIds={areaIds} picked={picked} toggle={toggleTracker} />}
        {current.id === 'schedule' && <SchedulePicker picked={picked} setPicked={setPicked} />}
        {current.id === 'goals' && <GoalPicker picked={picked} goals={goals} setGoals={setGoals} />}
        {current.id === 'first' && <FirstLog picked={picked} values={firstLog} setValues={setFirstLog} />}
      </div>

      <div className="onboard__foot">
        {step > 0 && <button className="btn" onClick={prev}>Back</button>}
        <span style={{ flex: 1 }} />
        {step > 0 && step < STEPS.length - 1 && (
          <button className="btn btn--ghost" onClick={next}>Skip this</button>
        )}
        {step < STEPS.length - 1 ? (
          <button
            className="btn btn--primary"
            onClick={next}
            disabled={current.id === 'areas' && areaIds.length === 0}
          >
            Continue <Icon name="arrow" size={15} />
          </button>
        ) : (
          <button className="btn btn--primary" onClick={finish}>
            <Icon name="check" size={15} /> Open my dashboard
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- stages */

function Welcome({ onDemo }) {
  return (
    <>
      <h1 className="onboard__title">Track your life.<br />Understand your patterns.<br />See your progress over time.</h1>
      <p className="onboard__lead">
        This is a place to record the things you care about — your body, your mind, your work, your money,
        the people around you — and to watch what they do over months rather than minutes.
      </p>
      <p className="onboard__lead">
        You decide what matters. Nothing is tracked unless you ask for it, and you can add or drop things
        whenever you like. Everything stays on this device.
      </p>

      <div className="grid" style={{ marginTop: 8 }}>
        {[
          ['Choose what to track', 'Pick from a catalogue of trackers, or write your own.', 'explore'],
          ['Log it in seconds', 'A single page each day, built from what you chose.', 'check'],
          ['See what it adds up to', 'Trends, goals and reviews across weeks, months and the year.', 'insights'],
        ].map(([title, blurb, icon]) => (
          <Card className="col-4" key={title}>
            <Icon name={icon} size={20} />
            <div>
              <p style={{ fontWeight: 600, fontSize: 14 }}>{title}</p>
              <p className="small muted" style={{ marginTop: 3 }}>{blurb}</p>
            </div>
          </Card>
        ))}
      </div>

      <p className="small muted" style={{ marginTop: 4 }}>
        Want to look around first?{' '}
        <button className="btn btn--sm" onClick={onDemo} style={{ marginLeft: 6 }}>
          Explore with a sample year
        </button>
      </p>
    </>
  );
}

function Baseline({ profile, setProfile }) {
  const set = (k, v) => setProfile((p) => ({ ...p, [k]: v }));
  return (
    <>
      <h1 className="onboard__title">A little about you</h1>
      <p className="onboard__lead">
        Only what changes how the app works — units for your measurements, a currency for your money,
        and a name so it can address you. Everything here is optional and editable later.
      </p>

      <Card title="Basics">
        <div className="form-grid">
          <Field label="Name"><TextInput value={profile.name} onChange={(e) => set('name', e.target.value)} placeholder="What should I call you?" /></Field>
          <Field label="Date of birth"><DateInput value={profile.dob} onChange={(e) => set('dob', e.target.value)} /></Field>
          <Field label="Location"><TextInput value={profile.location} onChange={(e) => set('location', e.target.value)} placeholder="City" /></Field>
          <Field label="Units">
            <Select value={profile.units} onChange={(e) => set('units', e.target.value)}
              options={[{ value: 'metric', label: 'Metric — kg, km, °C' }, { value: 'imperial', label: 'Imperial — lb, mi, °F' }]} />
          </Field>
          <Field label="Currency"><TextInput value={profile.currency} maxLength={3} onChange={(e) => set('currency', e.target.value)} /></Field>
          <Field label={`Height (${profile.units === 'metric' ? 'cm' : 'in'})`}><NumberInput value={profile.height} onChange={(e) => set('height', e.target.value)} /></Field>
        </div>
      </Card>

      <Card title="Life context" sub="Useful background, never required. It shapes which trackers get suggested.">
        <div className="form-grid">
          <Field label="Employment">
            <Select value={profile.employment} onChange={(e) => set('employment', e.target.value)}
              options={['', 'Employed', 'Self-employed', 'Freelancing', 'Studying', 'Looking', 'Between things'].map((v) => ({ value: v, label: v || 'Prefer not to say' }))} />
          </Field>
          <Field label="Relationship">
            <Select value={profile.relationship} onChange={(e) => set('relationship', e.target.value)}
              options={['', 'Single', 'Dating', 'In a relationship', 'Married', 'It is complicated'].map((v) => ({ value: v, label: v || 'Prefer not to say' }))} />
          </Field>
          <Field label="Living situation">
            <Select value={profile.living} onChange={(e) => set('living', e.target.value)}
              options={['', 'Alone', 'With partner', 'With family', 'Flatshare'].map((v) => ({ value: v, label: v || 'Prefer not to say' }))} />
          </Field>
        </div>
      </Card>
    </>
  );
}

function AreaPicker({ areaIds, toggle }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? AREAS : AREAS.filter((a) => SUGGESTED_AREAS.includes(a.id));
  return (
    <>
      <h1 className="onboard__title">Which parts of your life do you want to understand better?</h1>
      <p className="onboard__lead">
        Pick as many or as few as you like. The rest stay switched off and out of your way — you can turn
        any of them on later without losing anything.
      </p>

      <div className="grid">
        {shown.map((a) => (
          <button key={a.id} className="choice col-6" aria-pressed={areaIds.includes(a.id)} onClick={() => toggle(a.id)}>
            <span className="choice__check"><Icon name="check" size={13} /></span>
            <span style={{ minWidth: 0 }}>
              <span className="row" style={{ gap: 8 }}>
                <Icon name={a.icon} size={16} />
                <span style={{ fontWeight: 580, fontSize: 14 }}>{a.name}</span>
              </span>
              <span className="small muted" style={{ display: 'block', marginTop: 3 }}>{a.blurb}</span>
            </span>
          </button>
        ))}
      </div>

      {!showAll && (
        <button className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setShowAll(true)}>
          Show all {AREAS.length} areas
        </button>
      )}
      <p className="small muted">{areaIds.length} selected</p>
    </>
  );
}

function TrackerPicker({ areaIds, picked, toggle }) {
  const areas = AREAS.filter((a) => areaIds.includes(a.id));
  return (
    <>
      <h1 className="onboard__title">What specifically do you want to observe?</h1>
      <p className="onboard__lead">
        A tracker is just something you want to know. It does not have to become a goal — "I want to know my
        weight" is a complete reason on its own.
      </p>

      {areas.length === 0 && <p className="muted">Go back a step and choose at least one life area.</p>}

      {areas.map((a) => (
        <Card key={a.id} title={a.name} sub={a.blurb}>
          <div className="grid">
            {templatesForArea(a.id).map((t) => (
              <button key={t.id} className="choice col-6" aria-pressed={Boolean(picked[t.id])} onClick={() => toggle(t)}>
                <span className="choice__check"><Icon name="check" size={13} /></span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ fontWeight: 570, fontSize: 13.5 }}>{t.name}</span>
                  <span className="small muted" style={{ display: 'block', marginTop: 2 }}>
                    {t.subArea} · {FREQUENCIES[t.frequency].label.toLowerCase()}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </Card>
      ))}
      <p className="small muted">{Object.keys(picked).length} trackers selected</p>
    </>
  );
}

function SchedulePicker({ picked, setPicked }) {
  const ids = Object.keys(picked);
  const set = (id, patch) => setPicked((p) => ({ ...p, [id]: { ...p[id], ...patch } }));

  /**
   * Read the previous days from the updater's own argument, not from the render's
   * closure — otherwise three quick taps all start from the same stale array and
   * only the last one survives.
   */
  const toggleDay = (id, position) => setPicked((p) => {
    const day = absoluteDayAt(position);           // store the calendar day, not the column
    const days = p[id].daysOfWeek ?? [];
    return { ...p, [id]: { ...p[id], daysOfWeek: days.includes(day) ? days.filter((x) => x !== day) : [...days, day].sort() } };
  });

  const freqOptions = Object.entries(FREQUENCIES)
    .sort((a, b) => a[1].order - b[1].order)
    .map(([k, v]) => ({ value: k, label: v.label }));

  return (
    <>
      <h1 className="onboard__title">How often, and how much does it matter?</h1>
      <p className="onboard__lead">
        Anything marked <strong>planned</strong> is something you want to keep up with, and it gets counted on
        your daily page. Everything else stays available without ever nagging you. Both are changeable later.
      </p>

      {ids.length === 0 && <p className="muted">Nothing selected yet — go back and pick a few trackers.</p>}

      {/* Each control gets its own labelled column rather than a bare dropdown
          sharing a line with the tracker name. */}
      <div className="stack" style={{ gap: 10 }}>
        {ids.map((id) => {
          const t = TEMPLATE_BY_ID[id];
          const cfg = picked[id];
          const freq = FREQUENCIES[cfg.frequency];
          return (
            <Card key={id} className="schedule-card">
              <div className="schedule-card__grid">
                <div style={{ minWidth: 0 }}>
                  <p className="field__label">Tracker</p>
                  <p style={{ fontSize: 14, fontWeight: 580 }}>{t.name}</p>
                  <p className="small muted">{t.subArea} · {PURPOSES[cfg.purpose]?.label.toLowerCase()}</p>
                </div>

                <label className="field">
                  <span className="field__label">How often do you want to log it?</span>
                  <Select
                    value={cfg.frequency}
                    onChange={(e) => set(id, { frequency: e.target.value })}
                    options={freqOptions}
                    aria-label={`How often to log ${t.name}`}
                  />
                  <span className="small muted">{freq?.blurb}</span>
                </label>

                <div className="field">
                  <span className="field__label">Counts on your daily page?</span>
                  <label className="switch" style={{ height: 36 }}>
                    <input type="checkbox" checked={cfg.required} onChange={(e) => set(id, { required: e.target.checked })} />
                    <span className="switch__track" />
                    <span className="small">{cfg.required ? 'Planned' : 'Optional'}</span>
                  </label>
                  <span className="small muted">
                    {cfg.required ? 'Counted as missing if you skip it' : 'Never counted as missing'}
                  </span>
                </div>
              </div>

              {cfg.frequency === 'custom' && (
                <div>
                  <p className="field__label" style={{ marginBottom: 6 }}>Which days?</p>
                  <div className="pill-row">
                    {weekdayNames().map((d, i) => (
                      <button
                        key={d}
                        className="pill"
                        aria-pressed={(cfg.daysOfWeek ?? []).includes(absoluteDayAt(i))}
                        onClick={() => toggleDay(id, i)}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}

function GoalPicker({ picked, goals, setGoals }) {
  const goalable = Object.keys(picked).map((id) => TEMPLATE_BY_ID[id]).filter((t) => t.goals.length);
  const set = (id, patch) => setGoals((g) => ({ ...g, [id]: { ...g[id], ...patch } }));
  return (
    <>
      <h1 className="onboard__title">Any of these you want to aim at?</h1>
      <p className="onboard__lead">
        Goals are optional and separate from trackers. Skip this entirely if you just want to observe for a
        while and decide later — you can attach a goal to anything at any time.
      </p>

      {goalable.length === 0 && <p className="muted">None of your trackers need a goal. That is perfectly fine.</p>}

      <Card>
        {goalable.map((t) => {
          const g = goals[t.id] ?? {};
          return (
            <div className="tracker-row" key={t.id} style={{ flexWrap: 'wrap' }}>
              <div className="tracker-row__main" style={{ minWidth: 140 }}>
                <p className="tracker-row__name">{t.name}</p>
                <p className="tracker-row__meta">{t.subArea}</p>
              </div>
              <Select
                value={g.type ?? ''}
                onChange={(e) => set(t.id, { type: e.target.value })}
                aria-label={`Goal type for ${t.name}`}
                options={[{ value: '', label: 'No goal — just observe' },
                  ...t.goals.map((k) => ({ value: k, label: GOAL_LABELS[k] }))]}
              />
              {g.type && (
                <NumberInput
                  style={{ width: 120 }}
                  value={g.target ?? ''}
                  placeholder="Target"
                  aria-label={`Target for ${t.name}`}
                  onChange={(e) => set(t.id, { target: e.target.value })}
                />
              )}
              {g.type === 'reach' && (
                <NumberInput
                  style={{ width: 120 }}
                  value={g.baseline ?? ''}
                  placeholder="Starting at"
                  aria-label={`Starting point for ${t.name}`}
                  onChange={(e) => set(t.id, { baseline: e.target.value })}
                />
              )}
            </div>
          );
        })}
      </Card>
    </>
  );
}

const GOAL_LABELS = {
  reach: 'Reach a value',
  accumulate: 'Add up to a total',
  frequency: 'Do it N times a week',
  maintain: 'Hold a level',
  cap: 'Stay under a limit',
};

function FirstLog({ picked, values, setValues }) {
  const daily = useMemo(
    () => Object.keys(picked).map((id) => TEMPLATE_BY_ID[id]).filter((t) => picked[t.id].frequency === 'daily').slice(0, 4),
    [picked],
  );
  return (
    <>
      <h1 className="onboard__title">Log today, and you are set up</h1>
      <p className="onboard__lead">
        One entry is enough to get started — a single point is not a trend, but it is where every trend begins.
        You can leave this blank and log later.
      </p>

      {daily.length === 0 && <p className="muted">Nothing daily selected, so there is nothing to fill in here. Your dashboard is ready.</p>}

      {daily.map((t) => (
        <Card key={t.id} title={t.name} sub={t.subArea}>
          <TrackerForm
            tracker={t}
            compact
            values={values[t.id] ?? blankValues(t)}
            onChange={(key, v) => setValues((s) => ({ ...s, [t.id]: { ...(s[t.id] ?? blankValues(t)), [key]: v } }))}
          />
        </Card>
      ))}
    </>
  );
}
