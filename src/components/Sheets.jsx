import { useState } from 'react';
import Icon from './Icon';
import { Area, LogFields, Num, Pick, Select, Text } from './fields';
import { Mascot, Row, Sheet, catVars } from './ui';
import { CAT, CATEGORIES } from '../data/categories';
import { addDays, todayISO } from '../lib/dates';
import { isRepeating, longDay, toMin, toTime } from '../lib/model';
import { useOverlay } from '../lib/overlay';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { uid } from '../lib/state';

const nowTime = () => { const d = new Date(); return toTime(d.getHours() * 60 + d.getMinutes()); };
const REMINDERS = [['none', 'None'], ['10', '10 min'], ['30', '30 min'], ['60', '1 hour'], ['1440', '1 day']];
const REPEATS = [['none', 'Never'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']];
const catOptions = CATEGORIES.map((c) => [c.id, c.short || c.name]);

export function useForm(initial) {
  const [values, setValues] = useState(initial);
  const set = (key, value) => setValues((v) => ({ ...v, [key]: value }));
  return [values, set, (key) => ({ value: values[key], onChange: (v) => set(key, v) })];
}

const Save = ({ disabled, children }) => <button className="btn primary block" type="submit" disabled={disabled}>{children}</button>;
const Form = ({ onSubmit, children }) => (
  <form className="stack" onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>{children}</form>
);

/* -------------------------------------------------------------- choosing */

function AddSheet({ date }) {
  const { open, close } = useOverlay();
  const { go } = useRoute();
  const rows = [
    ['Plan', [['plus', 'books', 'Quick add', 'A title and a time, for today', () => open('quick', { date })],
      ['check', 'work', 'New task', 'Something you intend to do', () => open('task', { date })],
      ['calendar', 'sport', 'Plan my day', 'Fit tasks into free time', () => { close(); go('planning', { tab: 'plan' }); }]]],
    ['Schedule', [['clock', 'finance', 'New event', 'A time you need to attend', () => open('event', { date })]]],
    ['Log', [['edit', 'health', 'Record something', 'What actually happened', () => open('logPicker', { date })],
      ['play', 'books', 'Start a focus timer', 'Track time as you go', () => { close(); go('planning', { tab: 'focus' }); }]]],
  ];
  return (
    <Sheet title="Add" onClose={close}>
      {rows.map(([heading, items]) => (
        <div key={heading} className="stack-s">
          <h3 className="eyebrow">{heading}</h3>
          {items.map(([icon, cat, title, sub, run]) => (
            <div key={title} className="card flush"><Row icon={icon} cat={cat} title={title} sub={sub} onClick={run} /></div>
          ))}
        </div>
      ))}
    </Sheet>
  );
}

function LogPickerSheet({ date }) {
  const { open, close } = useOverlay();
  const { profile } = useStore();
  const mine = CATEGORIES.filter((c) => profile.categories.includes(c.id));
  return (
    <Sheet title="What are you logging?" onClose={close} tint="lilac">
      <div className="tiles">
        {mine.map((c) => (
          <button key={c.id} className="tile" style={catVars(c.id)} onClick={() => open('log', { cat: c.id, date })}>
            <span className="art"><img src={`/art/${c.id}.webp`} alt="" /></span>
            <span>{c.short || c.name}</span>
          </button>
        ))}
        <button className="tile" style={catVars('work')} onClick={() => open('note', { date })}>
          <span className="art"><img src="/art/day.webp" alt="" /></span>
          <span>Note</span>
        </button>
      </div>
    </Sheet>
  );
}

/* --------------------------------------------------------------- logging */

function LogSheet({ cat, id, date, preset }) {
  const store = useStore();
  const { close, notify } = useOverlay();
  const category = CAT[cat];
  const existing = id ? store.logs.find((l) => l.id === id) : null;
  const [data, set] = useForm(() => ({
    ...Object.fromEntries(category.fields.filter((f) => f.required).map((f) => [f.key, f.options[0]])),
    ...preset,
    ...existing?.data,
  }));
  const [meta, , bind] = useForm(() => ({
    date: existing?.date ?? date ?? todayISO(), time: existing?.time ?? nowTime(), note: existing?.note ?? '',
  }));
  const required = new Set(category.fields.filter((f) => f.required).map((f) => f.key));
  const filled = Object.entries(data).some(([k, v]) => !required.has(k) && v !== '' && v != null) || meta.note.trim()
    || (data.type && data.amount);

  const submit = () => {
    const out = { ...data };
    if (cat === 'sleep' && out.bed && out.woke) delete out.asleep;
    const migrated = existing?.id.startsWith('m_');
    store.save('logs', {
      id, cat, date: meta.date, time: meta.time, note: meta.note.trim(), data: out,
      title: migrated ? existing.title : category.title(out), summary: '',
    });
    close();
    if (!existing && !store.logs.length) notify('First entry saved', { body: 'That is day one of your streak.', mood: 'laughing' });
    else notify('Saved', { body: `${category.name} · ${longDay(meta.date)}`, mood: 'laughing' });
  };

  return (
    <Sheet title={existing ? `Edit ${category.name.toLowerCase()}` : category.log} onClose={close} tint={category.tint} art={cat}>
      <Form onSubmit={submit}>
        <div className="pair">
          <Text label="Logged for" type="date" required {...bind('date')} />
          <Text label="Time" type="time" {...bind('time')} />
        </div>
        <LogFields category={category} data={data} set={set} profile={store.profile} />
        <Area label="Notes" placeholder="Anything worth remembering?" {...bind('note')} />
        <Save disabled={!filled}>Save entry</Save>
      </Form>
    </Sheet>
  );
}

function NoteSheet({ id, date }) {
  const store = useStore();
  const { close, notify } = useOverlay();
  const existing = store.notes.find((n) => n.id === id);
  const [v, , bind] = useForm(() => ({ text: existing?.text ?? '', mood: existing?.mood ?? '', tags: existing?.tags ?? '' }));
  const submit = () => {
    store.save('notes', { id, ...v, text: v.text.trim(), date: existing?.date ?? date ?? todayISO(), time: existing?.time ?? nowTime() });
    close();
    notify('Note saved', { mood: 'happy' });
  };
  return (
    <Sheet title="Note" onClose={close} tint="mint">
      <Form onSubmit={submit}>
        <Area label="What's on your mind?" rows={5} autoFocus {...bind('text')} />
        <Pick label="Mood" options={['Low', 'Okay', 'Good', 'Great']} {...bind('mood')} />
        <Text label="Tags" placeholder="work, idea" {...bind('tags')} />
        <Save disabled={!v.text.trim()}>Save note</Save>
      </Form>
    </Sheet>
  );
}

/* ---------------------------------------------------------------- tasks */

function ListEditor({ label, items, onChange, placeholder }) {
  const [draft, setDraft] = useState('');
  const add = () => { if (draft.trim()) { onChange([...items, { id: uid('li'), title: draft.trim(), done: false }]); setDraft(''); } };
  return (
    <div className="field">
      <span>{label}</span>
      {items.map((i) => (
        <div key={i.id} className="chip-row">
          <span className="grow">{i.title}</span>
          <button type="button" className="icon-btn" aria-label={`Remove ${i.title}`} onClick={() => onChange(items.filter((x) => x.id !== i.id))}><Icon name="close" size={14} /></button>
        </div>
      ))}
      <div className="add-row">
        <input value={draft} placeholder={placeholder} aria-label={label} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
        <button type="button" className="icon-btn" onClick={add} aria-label="Add"><Icon name="plus" /></button>
      </div>
    </div>
  );
}

function TaskSheet({ id, date, preset }) {
  const store = useStore();
  const { close, notify } = useOverlay();
  const existing = store.tasks.find((t) => t.id === id);
  const [v, set, bind] = useForm(() => ({
    title: '', desc: '', date: date ?? todayISO(), time: '', duration: 30, priority: 0, reminder: 'none', repeat: 'none',
    cat: 'work', projectId: '', subtasks: [], notes: '', link: '', ...preset, ...existing,
  }));
  const submit = () => {
    store.save('tasks', { ...v, title: v.title.trim(), duration: Number(v.duration) || 30 });
    close();
    if (!existing) notify(store.tasks.length ? 'Task added' : 'First task added', { body: store.tasks.length ? '' : 'Tap the circle when you have done it.' });
  };
  return (
    <Sheet title={existing ? 'Edit task' : 'New task'} onClose={close}>
      <Form onSubmit={submit}>
        <Text label="Title" placeholder="What needs doing?" required autoFocus={!existing} {...bind('title')} />
        <Area label="Description" rows={2} {...bind('desc')} />
        <div className="pair">
          <Text label="Date (empty = inbox)" type="date" {...bind('date')} />
          <Text label="Time" type="time" {...bind('time')} />
        </div>
        <Num label="Duration" unit="min" {...bind('duration')} />
        <Pick label="Priority" options={[[1, 'P1 High'], [2, 'P2 Medium'], [3, 'P3 Low'], [0, 'None']]} required {...bind('priority')} />
        <Pick label="Reminder" options={REMINDERS} required {...bind('reminder')} />
        <Pick label="Repeat" options={REPEATS} required value={v.repeat} onChange={(x) => set('repeat', x)} />
        <Pick label="Category" options={catOptions} required {...bind('cat')} />
        <Select label="Project" options={[['', 'No project'], ...store.projects.map((p) => [p.id, p.name])]} {...bind('projectId')} />
        <ListEditor label="Subtasks" placeholder="Add a step" items={v.subtasks ?? []} onChange={(x) => set('subtasks', x)} />
        <Area label="Notes" rows={2} {...bind('notes')} />
        <Text label="Attachment link" type="url" placeholder="https://…" {...bind('link')} />
        <Save disabled={!v.title.trim()}>{existing ? 'Save task' : 'Create task'}</Save>
      </Form>
    </Sheet>
  );
}

function QuickSheet({ date }) {
  const store = useStore();
  const { close, notify } = useOverlay();
  const [v, , bind] = useForm({ title: '', time: '', priority: 0 });
  const submit = () => {
    store.save('tasks', { title: v.title.trim(), time: v.time, priority: v.priority, date: date ?? todayISO(), duration: 30, repeat: 'none', cat: 'work', subtasks: [] });
    close();
    notify('Added to today. Nice start!');
  };
  return (
    <Sheet title="Quick add" onClose={close}>
      <Form onSubmit={submit}>
        <Text label="What do you need to do?" autoFocus required {...bind('title')} />
        <Text label="Time" type="time" {...bind('time')} />
        <Pick label="Priority" options={[[1, 'P1'], [2, 'P2'], [3, 'P3']]} {...bind('priority')} />
        <Save disabled={!v.title.trim()}>Add to today</Save>
      </Form>
    </Sheet>
  );
}

function PickTaskSheet({ date, time, minutes }) {
  const store = useStore();
  const { close, open } = useOverlay();
  const waiting = store.tasks.filter((t) => !t.done && !t.date);
  return (
    <Sheet title={`Fill ${time}`} onClose={close} tint="mint">
      {waiting.length > 0 && (
        <div className="card flush list">
          {waiting.map((t) => (
            <Row key={t.id} cat={t.cat} title={t.title} sub={`${t.duration || 30} min`} trailing={<Icon name="plus" />}
              onClick={() => { store.save('tasks', { ...t, date, time }); close(); }} />
          ))}
        </div>
      )}
      <button className="btn primary block" onClick={() => open('task', { date, preset: { time, duration: Math.min(minutes, 60) } })}>New task at {time}</button>
    </Sheet>
  );
}

function RescheduleSheet({ kind, id, from }) {
  const store = useStore();
  const { close, notify } = useOverlay();
  const item = store[kind].find((x) => x.id === id);
  const timeKey = kind === 'events' ? 'start' : 'time';
  const today = todayISO();
  const [v, , bind] = useForm({ date: item?.date >= today ? item.date : today, time: item?.[timeKey] ?? '' });
  if (!item) return null;
  const move = (date, time = v.time) => {
    if (kind === 'tasks' && isRepeating(item)) {
      // Only this occurrence moves; the series keeps its rhythm.
      const day = from ?? today;
      const { id: _id, doneDates: _done, skippedDates: _skipped, createdAt: _made, updatedAt: _changed, ...copy } = item;
      store.save('tasks', { ...item, skippedDates: [...new Set([...(item.skippedDates ?? []), day])] });
      store.save('tasks', { ...copy, date, time, repeat: 'none', done: false });
    } else {
      store.save(kind, { ...item, date, [timeKey]: time, ...(kind === 'tasks' && { done: false, doneAt: undefined, notDone: undefined }) });
    }
    close();
    notify('Rescheduled', { body: `Moved to ${longDay(date)}${time ? ` at ${time}` : ''}` });
  };
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const later = Math.ceil((nowMin + 30) / 30) * 30;
  const passed = Boolean(item[timeKey]) && toMin(item[timeKey]) <= nowMin;
  return (
    <Sheet title="Reschedule" onClose={close}>
      <div className="chips wrap">
        {[
          passed ? later < 24 * 60 && [`Later today · ${toTime(later)}`, today, toTime(later)] : ['Today', today],
          ['Tomorrow', addDays(today, 1)], ['Next week', addDays(today, 7)],
        ].filter(Boolean).map(([label, d, at]) => (
          <button key={label} type="button" onClick={() => move(d, at)}>{label}</button>
        ))}
      </div>
      <Form onSubmit={() => move(v.date)}>
        <div className="pair">
          <Text label="Date" type="date" required {...bind('date')} />
          <Text label="Time" type="time" {...bind('time')} />
        </div>
        <Save>Move it</Save>
      </Form>
    </Sheet>
  );
}

/* --------------------------------------------------------------- events */

function EventSheet({ id, date }) {
  const store = useStore();
  const { close, notify } = useOverlay();
  const existing = store.events.find((e) => e.id === id);
  const [v, , bind] = useForm(() => ({
    title: '', date: date ?? todayISO(), start: '09:00', end: '10:00', location: '', withWho: '', cat: 'work', reminder: '30',
    repeat: 'none', desc: '', notes: '', link: '', ...existing,
  }));
  const submit = () => {
    store.save('events', { ...v, title: v.title.trim() });
    close();
    notify('Event saved', { body: longDay(v.date) });
  };
  return (
    <Sheet title={existing ? 'Edit event' : 'New event'} onClose={close}>
      <Form onSubmit={submit}>
        <Text label="Title" required autoFocus={!existing} {...bind('title')} />
        <Text label="Date" type="date" required {...bind('date')} />
        <div className="pair">
          <Text label="Starts" type="time" required {...bind('start')} />
          <Text label="Ends" type="time" {...bind('end')} />
        </div>
        <Text label="Location" {...bind('location')} />
        <Text label="With" {...bind('withWho')} />
        <Pick label="Category" options={[['work', 'Work'], ['health', 'Health'], ['social', 'Social'], ['home', 'Personal']]} required {...bind('cat')} />
        <Pick label="Reminder" options={REMINDERS} required {...bind('reminder')} />
        <Pick label="Repeat" options={REPEATS} required {...bind('repeat')} />
        <Area label="Description" rows={2} {...bind('desc')} />
        <Area label="Notes" rows={2} {...bind('notes')} />
        <Text label="Attachment link" type="url" placeholder="https://…" {...bind('link')} />
        <Save disabled={!v.title.trim()}>Save event</Save>
      </Form>
    </Sheet>
  );
}

/* ------------------------------------------------------ goals, projects */

const UNITS = {
  sport: ['km', 'times', 'hours'], books: ['books', 'pages', 'hours'], finance: ['€'], learning: ['lessons', 'hours', 'times'],
  health: ['steps', 'kg', 'times'], social: ['times', 'hours'], sleep: ['hours', 'times'], work: ['hours', 'times'], podcast: ['times', 'hours'],
  food: ['meals'], home: ['times', 'hours'],
};

function GoalSheet({ id }) {
  const store = useStore();
  const { close, notify } = useOverlay();
  const existing = store.goals.find((g) => g.id === id);
  const [v, set, bind] = useForm(() => ({
    title: '', cat: 'sport', type: 'total', target: '', unit: 'km', frame: 'long', end: '', initial: '', milestones: [], projectId: '',
    start: todayISO(), ...existing,
  }));
  const units = (UNITS[v.cat] ?? ['times']).map((u) => (u === 'kg' ? store.profile.weightUnit : u)).map((u) => (u === '€' ? [u, store.profile.currency] : [u, u]));
  if (v.unit && !units.some(([u]) => u === v.unit)) units.unshift([v.unit, v.unit]);
  const submit = () => {
    // Changing what is measured drops the mapping carried over from the old app.
    const moved = existing && (existing.unit !== v.unit || existing.cat !== v.cat);
    store.save('goals', {
      ...v, title: v.title.trim(), target: Number(v.target), initial: Number(v.initial) || 0,
      ...(moved ? { key: undefined, scale: undefined, baseline: undefined } : null),
    });
    close();
    if (!existing) notify(store.goals.length ? 'Goal created' : 'Your first goal is set', { body: 'Buddy will tell you if you are on pace.', mood: 'love' });
  };
  return (
    <Sheet title={existing ? 'Edit goal' : 'New goal'} onClose={close} tint="peach">
      <Form onSubmit={submit}>
        <Text label="What do you want to reach?" required autoFocus={!existing} {...bind('title')} />
        <Pick label="Area" options={catOptions} required value={v.cat} onChange={(cat) => { set('cat', cat); set('unit', UNITS[cat][0]); }} />
        <Pick label="Type" options={[['total', 'Add up to a total'], ['reach', 'Reach a level'], ['times', 'Times per period'], ['under', 'Keep under'], ['maintain', 'Maintain']]} required {...bind('type')} />
        <div className="pair">
          <Num label="Target" {...bind('target')} />
          <Select label="Unit" options={units} {...bind('unit')} />
        </div>
        <Pick label="Time frame" options={[['week', 'Weekly'], ['month', 'Monthly'], ['long', 'Long-term']]} required {...bind('frame')} />
        {v.frame === 'long' && <Text label="End date" type="date" {...bind('end')} />}
        <Num label="Already done before today (optional)" {...bind('initial')} />
        <ListEditor label="Milestones" placeholder="Add a milestone" items={v.milestones ?? []} onChange={(x) => set('milestones', x)} />
        <Select label="Linked project" options={[['', 'None'], ...store.projects.map((p) => [p.id, p.name])]} {...bind('projectId')} />
        <Save disabled={!v.title.trim() || !Number(v.target)}>{existing ? 'Save goal' : 'Create goal'}</Save>
      </Form>
    </Sheet>
  );
}

function ProjectSheet({ id }) {
  const store = useStore();
  const { close, notify } = useOverlay();
  const { go } = useRoute();
  const existing = store.projects.find((p) => p.id === id);
  const [v, set, bind] = useForm(() => ({ name: '', outcome: '', area: 'work', deadline: '', milestones: [], goalId: '', ...existing }));
  const submit = () => {
    const newId = store.save('projects', { ...v, name: v.name.trim() });
    close();
    if (!existing) {
      notify('Project created', { body: 'Add a task to give it a first step.', mood: 'laughing' });
      go('project', { id: newId });
    }
  };
  return (
    <Sheet title={existing ? 'Edit project' : 'New project'} onClose={close} tint="lilac">
      <Form onSubmit={submit}>
        <Text label="Name" required autoFocus={!existing} {...bind('name')} />
        <Area label="What does done look like?" rows={2} {...bind('outcome')} />
        <Pick label="Area" options={[['work', 'Work'], ['sport', 'Sport'], ['learning', 'Learning'], ['finance', 'Finance'], ['health', 'Health'], ['home', 'Home']]} required {...bind('area')} />
        <Text label="Deadline" type="date" {...bind('deadline')} />
        <ListEditor label="Milestones" placeholder="Add a milestone" items={v.milestones ?? []} onChange={(x) => set('milestones', x)} />
        <Select label="Linked goal" options={[['', 'None'], ...store.goals.map((g) => [g.id, g.title])]} {...bind('goalId')} />
        <Save disabled={!v.name.trim()}>{existing ? 'Save project' : 'Create project'}</Save>
      </Form>
    </Sheet>
  );
}

/* ---------------------------------------------------------------- other */

function CheckinSheet() {
  const store = useStore();
  const { close } = useOverlay();
  const [v, set, bind] = useForm({ title: '', cat: 'health' });
  const submit = () => { store.save('checkins', { title: v.title.trim(), cat: v.cat }); set('title', ''); };
  return (
    <Sheet title="Daily check-ins" onClose={close} tint="mint">
      {store.checkins.length > 0 && (
        <div className="card flush list">
          {store.checkins.map((c) => (
            <Row key={c.id} cat={c.cat} title={c.title} trailing={<Icon name="trash" />} onClick={() => store.remove('checkins', c.id)} />
          ))}
        </div>
      )}
      <Form onSubmit={submit}>
        <Text label="New check-in or habit" placeholder="Drink 2 L of water" {...bind('title')} />
        <Pick label="Category" options={catOptions} required {...bind('cat')} />
        <Save disabled={!v.title.trim()}>Add</Save>
      </Form>
    </Sheet>
  );
}

function ConfirmSheet({ title, body, label = 'Delete', onConfirm }) {
  const { close } = useOverlay();
  return (
    <Sheet title={title} onClose={close} tint="pink">
      <div className="center stack">
        <Mascot mood="crying" size={150} />
        <p>{body}</p>
        <button className="btn danger block" onClick={() => { close(); onConfirm(); }}>{label}</button>
        <button className="btn block" onClick={close}>Keep it</button>
      </div>
    </Sheet>
  );
}

function CategoryFilterSheet({ value, onChange }) {
  const { close } = useOverlay();
  const [on, setOn] = useState(value);
  const toggle = (id) => setOn((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  return (
    <Sheet title="Show categories" onClose={close}>
      <div className="chips wrap">
        {CATEGORIES.map((c) => (
          <button key={c.id} type="button" className="coloured" style={catVars(c.id)} aria-pressed={on.includes(c.id)} onClick={() => toggle(c.id)}>{c.short || c.name}</button>
        ))}
      </div>
      <button className="btn primary block" onClick={() => { onChange(on); close(); }}>Show {on.length} of {CATEGORIES.length}</button>
      <button className="btn block" onClick={() => setOn(on.length ? [] : CATEGORIES.map((c) => c.id))}>{on.length ? 'Clear all' : 'Select all'}</button>
    </Sheet>
  );
}

export const MENU = [
  ['home', 'home', 'Home'], ['history', 'history', 'Log history'], ['calendar', 'calendar', 'Calendar'], ['tasks', 'check', 'Tasks'],
  ['planning', 'clock', 'Planning'], ['projects', 'folder', 'Projects'], ['goals', 'target', 'Goals'], ['insights', 'insights', 'Insights'],
  ['notifications', 'bell', 'Notifications'], ['profile', 'user', 'Profile'], ['settings', 'settings', 'Settings'],
];

function MenuSheet() {
  const { close } = useOverlay();
  const { go } = useRoute();
  return (
    <Sheet title="Menu" onClose={close} tint="lilac">
      <div className="card flush list">
        {MENU.map(([view, icon, label]) => (
          <button key={view} className="list-row" onClick={() => { close(); go(view); }}>
            <Icon name={icon} /><span className="grow"><strong>{label}</strong></span><Icon name="chevron" size={16} className="muted" />
          </button>
        ))}
      </div>
    </Sheet>
  );
}

const SHEETS = {
  add: AddSheet, logPicker: LogPickerSheet, log: LogSheet, note: NoteSheet, task: TaskSheet, quick: QuickSheet, pickTask: PickTaskSheet,
  reschedule: RescheduleSheet, event: EventSheet, goal: GoalSheet, project: ProjectSheet, checkin: CheckinSheet, confirm: ConfirmSheet,
  categories: CategoryFilterSheet, menu: MenuSheet,
};

export default function Sheets() {
  const { sheet } = useOverlay();
  if (!sheet) return null;
  const Component = SHEETS[sheet.type];
  const { key, type, ...props } = sheet;
  return <Component key={key} {...props} />;
}
