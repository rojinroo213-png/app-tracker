import { useState } from 'react';
import Icon from '../components/Icon';
import { Check, Empty, Mascot, Page, Row, Section, Segmented, Summary, catVars } from '../components/ui';
import { CATEGORIES, fmtDur } from '../data/categories';
import { Duration } from '../components/fields';
import { useExternalEvents, useNow } from '../lib/hooks';
import { clock, dayItems, freeSlots, isDone, isSkipped, overdue, tasksOn, toMin, toTime } from '../lib/model';
import { useOverlay } from '../lib/overlay';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';

export default function Planning() {
  const { route } = useRoute();
  const [tab, setTab] = useState(route.tab ?? 'schedule');
  return (
    <Page tint="lilac" title="Planning" sub="Block your time and protect your focus.">
      <Segmented options={[['schedule', 'Schedule'], ['plan', 'Plan my day'], ['focus', 'Focus']]} value={tab} onChange={setTab} />
      {tab === 'schedule' && <Schedule setTab={setTab} />}
      {tab === 'plan' && <PlanDay setTab={setTab} />}
      {tab === 'focus' && <Focus taskId={route.task} />}
    </Page>
  );
}

function Schedule({ setTab }) {
  const store = useStore();
  const { today, profile, tasks } = store;
  const { open } = useOverlay();
  const { go } = useRoute();
  const external = useExternalEvents();
  const booked = dayItems(store, external, today, { withLogs: false }).filter((i) => i.time);
  const slots = freeSlots(booked, profile.hours);
  const planned = booked.reduce((a, i) => a + (i.end ? toMin(i.end) - toMin(i.time) : 30), 0);
  const free = slots.reduce((a, [s, e]) => a + e - s, 0);
  const waiting = tasks.filter((t) => !t.done && !t.date);
  const rows = [
    ...booked.map((i) => ({ at: toMin(i.time), item: i })),
    ...slots.map(([s, e]) => ({ at: s, free: e - s })),
  ].sort((a, b) => a.at - b.at);

  if (!booked.length && !waiting.length) {
    return <Empty mood="confused" tint="lilac" title="Your day is unplanned" body="Add tasks or events and Buddy shows where the free time is." button="Add something" onClick={() => open('add')} />;
  }
  return (
    <>
      <Summary items={[[fmtDur(planned), 'Planned', null, 'lilac'], [slots.length, 'Free windows', null, 'mint'], [fmtDur(free), 'Free time', null, 'sky']]} />
      <div className="timeline">
        {rows.map((r) => (
          <div key={r.item?.id ?? `free${r.at}`} className="time-row">
            <span>{clock(toTime(r.at), profile.timeFormat)}</span>
            {r.item ? (
              <button className="block-card" style={catVars(r.item.cat || 'work')} onClick={() => r.item.kind !== 'external' && go(r.item.kind, { id: r.item.id })}>
                <strong>{r.item.title}</strong>
                <small>{r.item.end ? fmtDur(toMin(r.item.end) - r.at) : ''}{r.item.priority ? ` · P${r.item.priority}` : ''}</small>
              </button>
            ) : (
              <button className="free-slot" onClick={() => open('pickTask', { date: today, time: toTime(r.at), minutes: r.free })}>
                <Icon name="plus" size={14} /> Free {fmtDur(r.free)}
              </button>
            )}
          </div>
        ))}
      </div>
      {waiting.length > 0 && (
        <Section title="Not scheduled yet" action="Plan my day" onAction={() => setTab('plan')}>
          <div className="card flush list">{waiting.map((t) => <Row key={t.id} cat={t.cat} title={t.title} sub={fmtDur(t.duration || 30)} onClick={() => go('task', { id: t.id })} />)}</div>
        </Section>
      )}
      <button className="btn primary block" onClick={() => setTab('focus')}>Start focus session</button>
    </>
  );
}

function PlanDay({ setTab }) {
  const store = useStore();
  const { today, profile, tasks } = store;
  const { notify, open } = useOverlay();
  const external = useExternalEvents();
  const now = useNow();
  const candidates = [
    ...overdue(tasks, today),
    ...tasks.filter((t) => !t.date && !t.done && !t.notDone),
    ...tasksOn(tasks, today).filter((t) => !t.time && !isDone(t, today) && !isSkipped(t, today)),
  ].sort((a, b) => (a.priority || 4) - (b.priority || 4));
  const [picked, setPicked] = useState(() => new Set(candidates.map((t) => t.id)));
  const [energy, setEnergy] = useState('mid');

  if (!candidates.length) {
    return <Empty mood="thinking" tint="lilac" title="Nothing to plan yet" body="Tasks without a time show up here, ready to be fitted into your day." button="Add a task" onClick={() => open('task', { date: '' })} />;
  }

  // Place tasks into the free time left today, most urgent first. Low energy keeps blocks short and leaves air between them.
  const nowMin = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15;
  const gaps = freeSlots(dayItems(store, external, today, { withLogs: false }), profile.hours, nowMin).map((g) => [...g]);
  const rest = energy === 'low' ? 15 : energy === 'mid' ? 5 : 0;
  const plan = [];
  const left = [];
  candidates.filter((t) => picked.has(t.id)).forEach((t) => {
    const length = Number(t.duration) || 30;
    const gap = gaps.find(([s, e]) => e - s >= length);
    if (!gap) { left.push(t); return; }
    plan.push({ task: t, at: gap[0], length });
    gap[0] += length + rest;
  });

  const apply = () => {
    plan.forEach((p) => store.save('tasks', { ...p.task, date: today, time: toTime(p.at) }));
    notify('Your day is planned', { body: `${plan.length} tasks placed` });
    setTab('schedule');
  };
  const toggle = (id) => setPicked((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });

  return (
    <>
      <Section title="Tasks to fit">
        <div className="card flush">
          {candidates.map((t) => (
            <div key={t.id} className="check-row">
              <Check on={picked.has(t.id)} label={t.title} onClick={() => toggle(t.id)} />
              <span className="grow">{t.title}</span><small className="muted">{fmtDur(t.duration || 30)}</small>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Your energy today">
        <Segmented options={[['low', 'Low'], ['mid', 'Medium'], ['high', 'High']]} value={energy} onChange={setEnergy} />
      </Section>
      <Section title="Suggested slots">
        {plan.map((p) => (
          <div key={p.task.id} className="time-row">
            <span>{clock(toTime(p.at), profile.timeFormat)}</span>
            <div className="block-card" style={catVars(p.task.cat)}><strong>{p.task.title}</strong><small>{fmtDur(p.length)}</small></div>
          </div>
        ))}
        {!plan.length && <p className="quiet card">No free time left inside your working hours today.</p>}
        {left.length > 0 && <p className="muted">{left.length} task{left.length > 1 ? 's do' : ' does'} not fit today.</p>}
      </Section>
      <button className="btn primary block" disabled={!plan.length} onClick={apply}>Apply plan</button>
    </>
  );
}

/* ----------------------------------------------------------------- focus */

const KEY = 'buddy:focus';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const elapsed = (f, now) => f.banked + (f.since ? now - f.since : 0);

function Focus({ taskId }) {
  const store = useStore();
  const { today, sessions, tasks } = store;
  const { notify } = useOverlay();
  const now = useNow(1000).getTime();
  const [focus, setFocus] = useState(read);
  const [finished, setFinished] = useState(null);
  const task = tasks.find((t) => t.id === taskId);
  const [title, setTitle] = useState(task?.title ?? '');
  const [minutes, setMinutes] = useState(task?.duration ?? 60);
  const [also, setAlso] = useState([]);
  const [logAs, setLogAs] = useState('work');

  const put = (next) => { setFocus(next); next ? localStorage.setItem(KEY, JSON.stringify(next)) : localStorage.removeItem(KEY); };
  const toggleAlso = (x) => setAlso((a) => (a.includes(x) ? a.filter((y) => y !== x) : [...a, x]));

  if (finished) {
    const save = () => {
      store.save('sessions', finished);
      if (logAs) {
        const data = { minutes: finished.minutes, ...(logAs === 'work' && { project: finished.title, workType: 'Deep work' }), ...(logAs === 'learning' && { subject: finished.title }), ...(logAs === 'home' && { activity: 'Custom', custom: finished.title }), ...(logAs === 'sport' && { sport: 'Other', other: finished.title }), ...(CATEGORIES.some((c) => c.id === logAs && c.custom) && { what: finished.title }) };
        store.save('logs', { cat: logAs, date: today, time: finished.start, data, title: finished.title, note: finished.also.length ? `Also: ${finished.also.join(', ')}` : '' });
      }
      put(null); setFinished(null);
      notify('Session saved', { body: fmtDur(finished.minutes), mood: 'laughing' });
    };
    return (
      <div className="card center stack wash-lilac">
        <Mascot mood="laughing" size={150} />
        <h2>Session finished</h2>
        <p>{finished.title}</p>
        <Summary items={[[fmtDur(finished.planned), 'Planned', null, 'sky'], [fmtDur(finished.minutes), 'Actual', null, 'mint'], [finished.interruptions, 'Pauses', null, 'peach']]} />
        <p className="muted">Also add it to your log history as</p>
        <div className="chips wrap">
          {[['work', 'Work'], ['learning', 'Learning'], ['sport', 'Sport'], ['home', 'Home'], ...CATEGORIES.filter((c) => c.custom).map((c) => [c.id, c.name]), ['', 'Don’t log']].map(([id, label]) => (
            <button key={label} aria-pressed={logAs === id} onClick={() => setLogAs(id)}>{label}</button>
          ))}
        </div>
        <button className="btn primary block" onClick={save}>Save session</button>
        <button className="link" onClick={() => { put(null); setFinished(null); }}>Discard</button>
      </div>
    );
  }

  if (focus) {
    const spent = elapsed(focus, now);
    const left = focus.planned * 60000 - spent;
    const s = Math.abs(Math.round(left / 1000));
    const running = Boolean(focus.since);
    const finish = () => setFinished({
      title: focus.title, date: today, start: focus.start, planned: focus.planned, minutes: Math.max(1, Math.round(spent / 60000)),
      also: focus.also, interruptions: focus.interruptions,
    });
    return (
      <div className="card center stack wash-lilac">
        <p className="eyebrow">{running ? 'Focusing on' : 'Paused'}</p>
        <h2>{focus.title}</h2>
        <div className="ring" style={{ '--pct': Math.min(100, (spent / (focus.planned * 60000)) * 100) }}>
          <div>
            <strong role="timer">{left < 0 ? '+' : ''}{String(Math.floor(s / 60)).padStart(2, '0')}:{String(s % 60).padStart(2, '0')}</strong>
            <small>{left < 0 ? 'over plan' : 'left'}</small>
          </div>
        </div>
        {focus.also.length > 0 && <p className="muted">Also: {focus.also.join(', ')}</p>}
        <div className="pair full">
          <button className="btn" onClick={() => put(running
            ? { ...focus, banked: spent, since: null, interruptions: focus.interruptions + 1 }
            : { ...focus, since: Date.now() })}>
            <Icon name={running ? 'pause' : 'play'} size={16} /> {running ? 'Pause' : 'Resume'}
          </button>
          <button className="btn primary" onClick={finish}>Finish</button>
        </div>
      </div>
    );
  }

  const start = () => {
    const d = new Date();
    put({ title: title.trim() || 'Focus', planned: Number(minutes) || 25, since: Date.now(), banked: 0, also, interruptions: 0, start: toTime(d.getHours() * 60 + d.getMinutes()) });
  };
  const recent = [...sessions].sort((a, b) => `${b.date}${b.start}`.localeCompare(`${a.date}${a.start}`)).slice(0, 5);
  return (
    <>
      {!recent.length && <Empty mood="neutral" tint="lilac" title="No focus session yet" body="Choose what you are working on and press start. Buddy keeps the time." />}
      <div className="card stack">
        <label className="field"><span>Primary activity</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What are you focusing on?" list="focus-tasks" />
          <datalist id="focus-tasks">{tasks.filter((t) => !t.done).map((t) => <option key={t.id} value={t.title} />)}</datalist>
        </label>
        <div className="field"><span>Length</span>
          <div className="chips wrap">{[25, 45, 60, 90].map((m) => <button type="button" key={m} aria-pressed={Number(minutes) === m} onClick={() => setMinutes(m)}>{fmtDur(m)}</button>)}</div>
        </div>
        <Duration label="Or set your own" value={minutes} onChange={setMinutes} />
        <div className="field"><span>Also happening</span>
          <div className="chips wrap">{['Music', 'Podcast', 'Laundry', 'Coffee'].map((x) => <button key={x} aria-pressed={also.includes(x)} onClick={() => toggleAlso(x)}>{x}</button>)}</div>
        </div>
        <button className="btn primary block" onClick={start}><Icon name="play" size={16} /> Start timer</button>
      </div>
      {recent.length > 0 && (
        <Section title="Recent sessions">
          <div className="card flush list">{recent.map((r) => <Row key={r.id} cat="work" icon="clock" title={r.title} sub={`${r.date} · ${fmtDur(r.minutes)} of ${fmtDur(r.planned)}`} trailing={<Icon name="trash" />} onClick={() => store.remove('sessions', r.id)} />)}</div>
        </Section>
      )}
    </>
  );
}
