import FollowUp from '../components/FollowUp';
import { TaskRow } from './Tasks';
import { useState } from 'react';
import Icon from '../components/Icon';
import { AppHeader, Art, Badge, Bar, CatIcon, Check, Mascot, Priority, Row, catVars } from '../components/ui';
import { fmtWeight } from '../data/categories';
import { addDays, parse, startOfMonth, dateRange, weekStart } from '../lib/dates';
import { useExternalEvents, useNow, useWeather } from '../lib/hooks';
import { habitStats, useChecks } from '../lib/habits';
import { clock, dayItems, goalStatus, isDone, shortDay, tasksOn, toggleDone, occursOn, overdue } from '../lib/model';
import { useOverlay } from '../lib/overlay';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';

export default function Home() {
  const store = useStore();
  const { today, profile, tasks, events, logs, goals, checkins, notes } = store;
  const fresh = !tasks.length && !events.length && !logs.length && !goals.length && !notes.length && !checkins.length;
  const now = useNow();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const started = [logs.length, tasks.length, goals.length].filter(Boolean).length;

  return (
    <div className="page tint-sky home">
      <AppHeader />
      <main>
        <div className="home-top">
          <ClockCard now={now} fmt={profile.timeFormat} />
          <WeatherCard />
          <MonthCard />
          <div className="greeting">
            <div>
              <h1>{greeting}{profile.name ? `, ${profile.name}` : ''}.</h1>
              <p>What is happening in your life today?</p>
            </div>
            {fresh ? <Mascot mood="hello" size={130} /> : <Art name="day" size={104} />}
          </div>
        </div>

        {started < 3 && !profile.hideStart && <StartHere started={started} />}

        <div className="columns">
          <div>
            <Today />
            <Upcoming />
          </div>
          <div>
            <Checkins />
            <Goals />
            <Journal today={today} />
          </div>
          <div>
            <Habits />
            <Glance />
          </div>
        </div>
      </main>
    </div>
  );
}

function ClockCard({ now, fmt }) {
  const h = now.getHours();
  const time = `${String(fmt === '12' ? h % 12 || 12 : h).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return (
    <div className="card mini wash-peach">
      <Icon name={h >= 6 && h < 19 ? 'sun' : 'moon'} size={15} className="corner" />
      <p className="big">{time}{fmt === '12' && <small> {h < 12 ? 'AM' : 'PM'}</small>}</p>
    </div>
  );
}

const sky = (code) => (code === 0 ? 'Clear' : code <= 3 ? 'Cloudy' : code <= 48 ? 'Fog' : code <= 67 || (code >= 80 && code <= 82) ? 'Rain' : code <= 86 ? 'Snow' : 'Storm');

function WeatherCard() {
  const { profile } = useStore();
  const { go } = useRoute();
  const w = useWeather(profile.city, profile.place);
  return (
    <button className="card mini wash-sky" onClick={() => go('settings', { section: 'profile' })}>
      <span className="temp"><Icon name={w.status === 'ok' && w.code > 1 ? 'cloud' : new Date().getHours() < 6 || new Date().getHours() >= 19 ? 'moon' : 'sun'} size={20} />{w.status === 'ok' ? `${w.temp}°C` : '—'}</span>
      <small>
        {w.status === 'unset' ? 'Add your city' : w.status === 'unknown' ? 'City not found' : w.status === 'offline' ? 'No connection'
          : w.status === 'ok' ? `${profile.city} · ${sky(w.code)}` : profile.city}
      </small>
    </button>
  );
}

function MonthCard() {
  const { tasks, today } = useStore();
  let done = 0;
  let total = 0;
  dateRange(startOfMonth(today), today).forEach((d) => tasksOn(tasks, d).forEach((t) => { total += 1; if (isDone(t, d)) done += 1; }));
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="card month wash-mint">
      <div className="split"><strong>Monthly progress</strong><Icon name="chart" size={15} /></div>
      <Bar pct={pct} />
      <small>{total ? `${pct}% · ${done} of ${total} tasks done this month` : 'No tasks yet this month'}</small>
    </div>
  );
}

function StartHere({ started }) {
  const { open } = useOverlay();
  const { setProfile, logs, tasks, goals } = useStore();
  const steps = [
    ['edit', 'health', 'Log your first entry', 'Sleep, food, a walk: anything', logs.length, () => open('logPicker')],
    ['check', 'work', 'Add a task', 'Something you want to get done', tasks.length, () => open('task')],
    ['target', 'books', 'Set a goal', 'What are you moving toward?', goals.length, () => open('goal')],
  ];
  return (
    <div className="card wash-lilac start">
      <div className="split"><h2>Start here</h2><span className="muted">{started} of 3</span></div>
      <div className="list">
        {steps.map(([icon, cat, title, sub, done, run]) => (
          <Row key={title} icon={done ? 'check' : icon} cat={cat} title={title} sub={sub} onClick={run} />
        ))}
      </div>
      <button className="link" onClick={() => setProfile({ hideStart: true })}>Hide this</button>
    </div>
  );
}

function Today() {
  const store = useStore();
  const { today, profile } = store;
  const { open } = useOverlay();
  const { go } = useRoute();
  const external = useExternalEvents();
  const [draft, setDraft] = useState('');
  const items = dayItems(store, external, today, { withLogs: false }).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const mine = items.filter((i) => i.kind === 'task');
  const done = mine.filter((i) => i.done).length;
  const late = overdue(store.tasks, today);

  const add = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    store.save('tasks', { title: draft.trim(), date: today, time: '', duration: 30, priority: 0, repeat: 'none', cat: 'work', subtasks: [] });
    setDraft('');
  };

  return (
    <section className="section">
      <div className="section-head"><h2>Today</h2><button className="link" onClick={() => go('calendar', { mode: 'day' })}>View all</button></div>
      {late.length > 0 && (
        <div className="card flush">
          <p className="eyebrow late-head">Still open from earlier</p>
          {late.map((t) => <TaskRow key={t.id} task={t} />)}
        </div>
      )}
      {mine.length > 0 && (
        <div className="progress-line"><Bar pct={(done / mine.length) * 100} /><span>{done} of {mine.length} done</span></div>
      )}
      <div className="card flush">
        {items.map((i) => {
          const checked = i.kind === 'task' ? i.done : Boolean(i.ref.attended);
          const toggle = () => {
            if (i.kind === 'task') store.save('tasks', toggleDone(i.ref, today));
            else if (i.kind === 'event') store.save('events', { ...i.ref, attended: !i.ref.attended });
          };
          const openItem = () => i.kind !== 'external' && go(i.kind, { id: i.id, date: today });
          return (
            <div key={i.id} className={`agenda-row${checked ? ' done' : ''}`}>
              <div className="agenda-when">
                <span>{i.time ? clock(i.time, profile.timeFormat) : 'Any time'}</span>
                {i.kind !== 'external' && <Check on={checked} missed={i.skipped} onClick={toggle} label={`Mark ${i.title} done`} />}
              </div>
              <span className="rule" style={catVars(i.cat || 'work')} />
              <div className="agenda-main">
                <button className="agenda-text" onClick={openItem}>
                  <span><strong>{i.title}</strong> <em className="tag">{i.kind === 'task' ? 'task' : 'event'}</em> <Priority value={i.priority} /></span>
                  {i.sub && <small>{i.sub}</small>}
                </button>
                {i.kind === 'task' && <FollowUp task={i.ref} date={today} />}
              </div>
              <CatIcon cat={i.cat} />
            </div>
          );
        })}
        {!items.length && <p className="quiet">Nothing planned yet. <button className="link" onClick={() => open('event')}>Add an event</button></p>}
        <form className="add-row inline" onSubmit={add}>
          <button type="submit" className="icon-btn" aria-label="Add task"><Icon name="plus" /></button>
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="What's next?" aria-label="Add a task for today" />
        </form>
      </div>
    </section>
  );
}

function Upcoming() {
  const { events, today, profile } = useStore();
  const { go } = useRoute();
  const external = useExternalEvents();
  const [shown, setShown] = useState(true);
  const list = dateRange(addDays(today, 1), addDays(today, 14)).flatMap((d) => [
    ...events.filter((e) => occursOn(e, d)).map((e) => ({ ...e, day: d })),
    ...external.filter((e) => e.date === d).map((e) => ({ ...e, day: d, external: true })),
  ].sort((a, b) => a.start.localeCompare(b.start))).slice(0, 3);
  if (!list.length) return null;
  return (
    <div className="card flush fold">
      <button className="fold-head" aria-expanded={shown} onClick={() => setShown(!shown)}><h2>Upcoming events</h2><Icon name="chevron" size={16} /></button>
      {shown && (
        <div className="list">
          {list.map((e) => (
            <Row key={`${e.id}${e.day}`} icon="calendar" cat={e.cat || 'work'} title={e.title}
              sub={`${shortDay(e.day, today)}${e.start ? ` · ${clock(e.start, profile.timeFormat)}` : ''}`}
              onClick={() => !e.external && go('event', { id: e.id })} />
          ))}
        </div>
      )}
    </div>
  );
}

function Checkins() {
  const store = useStore();
  const { checkins, today } = store;
  const { open } = useOverlay();
  const { go } = useRoute();
  const { isOn, flip } = useChecks(store);
  const [shown, setShown] = useState(true);
  return (
    <div className="card flush fold">
      <button className="fold-head" aria-expanded={shown} onClick={() => setShown(!shown)}><h2>Daily check-ins</h2><Icon name="chevron" size={16} /></button>
      {shown && (
        <>
          {checkins.map((c) => (
            <div key={c.id} className="check-row">
              <Check on={isOn(c.id, today)} onClick={() => flip(c.id, today)} label={c.title} />
              <button className="check-open" onClick={() => go('habit', { id: c.id })}>
                <Badge cat={c.cat} />
                <span className="grow">{c.title}</span>
                <Icon name="chevron" size={14} className="muted" />
              </button>
            </div>
          ))}
          <div className="split add-row inline">
            <button className="add-row as-button" onClick={() => open('checkin')}><Icon name="plus" /> New habit</button>
            {checkins.length > 0 && <button className="link" onClick={() => go('habits')}>All habits</button>}
          </div>
        </>
      )}
    </div>
  );
}

function Goals() {
  const { goals, logs, today, profile } = useStore();
  const { go } = useRoute();
  const open = goals.map((g) => [g, goalStatus(g, logs, today)]).filter(([, s]) => !s.done).slice(0, 3);
  if (!open.length) return null;
  const unit = (u) => (u === '€' ? profile.currency : u);
  return (
    <section className="section">
      <div className="section-head"><h2>Today’s goals</h2><button className="link" onClick={() => go('goals')}>All goals</button></div>
      <div className="card glow-peach">
        {open.map(([g, s]) => (
          <button key={g.id} className="goal-line" onClick={() => go('goal', { id: g.id })}>
            <span className="split"><strong>{g.title}</strong><small>{s.pct}% · {s.value.toLocaleString()} / {s.target.toLocaleString()} {unit(g.unit)}</small></span>
            <Bar pct={s.pct} cat={g.cat} />
          </button>
        ))}
      </div>
    </section>
  );
}

function Habits() {
  const store = useStore();
  const { checkins, checks, today } = store;
  const { go } = useRoute();
  const { isOn, flip } = useChecks(store);
  if (!checkins.length) return null;
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(today), i));
  const best = Math.max(...checkins.map((c) => habitStats(checks, c.id, today).current));
  return (
    <section className="section">
      <div className="section-head"><h2>Habits</h2><button className="link" onClick={() => go('habits')}>Open</button></div>
      <div className="card habits">
        <div className="habit-row head">
          <span>Habit</span>
          {week.map((d) => <span key={d}>{'SMTWTFS'[parse(d).getDay()]}</span>)}
        </div>
        {checkins.slice(0, 6).map((c) => (
          <div key={c.id} className="habit-row">
            <button className="name" onClick={() => go('habit', { id: c.id })}>{c.title}</button>
            {week.map((d) => {
              if (d > today) return <span key={d} className="cell future" />;
              const on = isOn(c.id, d);
              return (
                <button key={d} className={`cell${on ? ' on' : ''}`} aria-pressed={on} aria-label={`${c.title}, ${d}`} onClick={() => flip(c.id, d)}>
                  <Icon name={on ? 'check' : 'close'} size={11} />
                </button>
              );
            })}
          </div>
        ))}
        {best > 1 && <span className="streak">☆ {best} day streak</span>}
      </div>
    </section>
  );
}

function Journal({ today }) {
  const store = useStore();
  const { notify } = useOverlay();
  const { go } = useRoute();
  const [text, setText] = useState('');
  const save = () => {
    const d = new Date();
    store.save('notes', { date: today, time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, text: text.trim() });
    setText('');
    notify('Note saved', { action: 'View', onAction: () => go('history') });
  };
  return (
    <section className="section">
      <div className="section-head"><div><h2>Journal</h2><small className="muted">Quick capture</small></div></div>
      <div className="card journal wash-mint">
        <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="What’s on your mind today?" aria-label="Journal" />
        <div className="split">
          <Icon name="edit" size={16} />
          <button className="btn primary small" disabled={!text.trim()} onClick={save}>Save</button>
        </div>
      </div>
    </section>
  );
}

function Glance() {
  const { logs, today, profile } = useStore();
  const { go } = useRoute();
  const month = logs.filter((l) => l.date >= startOfMonth(today) && l.date <= today);
  const total = (type) => month.filter((l) => l.cat === 'finance' && l.data.type === type).reduce((a, l) => a + (Number(l.data.amount) || 0), 0);
  const saved = total('Savings');
  const spent = total('Expense');
  const latest = (f) => [...logs].filter(f).sort((a, b) => a.date.localeCompare(b.date)).pop();
  const steps = latest((l) => l.cat === 'health' && l.data.steps);
  const weight = latest((l) => l.cat === 'health' && l.data.weight);
  const book = latest((l) => l.cat === 'books');
  const reading = profile.currentlyReading?.title || book?.data.book;
  const tiles = [
    ['finance', 'money', 'Finance', saved || spent ? `${profile.currency}${(saved || spent).toLocaleString()}` : '—', saved ? 'saved this month' : spent ? 'spent this month' : 'Not logged'],
    steps ? ['health', 'body', 'Steps', Number(steps.data.steps).toLocaleString(), shortDay(steps.date, today)]
      : ['health', 'body', 'Weight', weight ? fmtWeight(weight.data.weight, profile) : '—', weight ? shortDay(weight.date, today) : 'Not logged'],
    ['books', 'books', 'Reading', book?.data.pages ? `${book.data.pages} pages` : reading ? 'On the go' : '—', reading || 'Not logged'],
  ];
  return (
    <section className="section">
      <div className="section-head"><h2>At a glance</h2></div>
      <div className="summary glance">
        {tiles.map(([cat, icon, label, value, sub]) => (
          <button key={label} className="card glance-tile" style={catVars(cat)} onClick={() => go('insight', { cat })}>
            <span className="cat-icon"><Icon name={icon} size={17} /></span>
            <small>{label}</small>
            <strong>{value}</strong>
            <span>{sub}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
