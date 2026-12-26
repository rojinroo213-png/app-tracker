import { useState } from 'react';
import Icon from './Icon';
import { Area, Duration, LogFields, Num, Pick, Save, Select, Text } from './fields';
import { Art, Mascot, Need, Row, Sheet, catVars } from './ui';
import { CAT, CATEGORIES, COLOURS, fmtDur, tracked } from '../data/categories';
import { goalKinds } from '../data/goalKinds';
import { PICKABLE } from './Icon';
import { addDays, todayISO } from '../lib/dates';
import { isRepeating, longDay, toMin, toTime } from '../lib/model';
import { useOverlay } from '../lib/overlay';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { uid } from '../lib/state';

const nowTime = () => { const d = new Date(); return toTime(d.getHours() * 60 + d.getMinutes()); };
const REMINDERS = [['none', 'None'], ['10', '10 min'], ['30', '30 min'], ['60', '1 hour'], ['1440', '1 day']];
const REPEATS = [['none', 'Never'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']];
const catOptions = () => CATEGORIES.map((c) => [c.id, c.short || c.name]);

export function useForm(initial) {
  const [values, setValues] = useState(initial);
  const set = (key, value) => setValues((v) => ({ ...v, [key]: value }));
  return [values, set, (key) => ({ value: values[key], onChange: (v) => set(key, v) })];
}

const Form = ({ onSubmit, children }) => (
  <form className="stack" onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
    <p className="legend-need"><Need /> Needed to save</p>
    {children}
  </form>
);

/* -------------------------------------------------------------- choosing */

function AddSheet({ date }) {
  const { open, close } = useOverlay();
  const { route, go } = useRoute();
  // Adding a goal from a category's page starts in that category.
  const viewing = route.view === 'insight' ? route.cat : undefined;
  const rows = [
    ['Plan', [['plus', 'books', 'Quick add', 'A title and a time, for today', () => open('quick', { date })],
      ['check', 'work', 'New task', 'Something you intend to do', () => open('task', { date })],
      ['calendar', 'sport', 'Plan my day', 'Fit tasks into free time', () => { close(); go('planning', { tab: 'plan' }); }],
      ['target', 'learning', 'New goal', 'Something to move toward', () => open('goal', { cat: viewing })]]],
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
  const mine = tracked(profile);
  return (
    <Sheet title="What are you logging?" onClose={close} tint="lilac">
      <div className="tiles">
        {mine.map((c) => (
          <button key={c.id} className="tile" style={catVars(c.id)} onClick={() => open('log', { cat: c.id, date })}>
            <Art name={c.id} size={62} />
            <span>{c.short || c.name}</span>
          </button>
        ))}
        <button className="tile" style={catVars('work')} onClick={() => open('note', { date })}>
          <span className="art"><img src="/art/day.webp" alt="" /></span>
          <span>Note</span>
        </button>
        <button className="tile new" onClick={() => open('category', { then: 'log', date })}>
          <span className="art icon-art"><Icon name="plus" size={28} /></span>
          <span>New category</span>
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
  // Only new money entries insist on an amount, so editing an older one is never blocked.
  const needsAmount = cat === 'finance' && !existing;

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
        <LogFields category={category} data={data} set={set} profile={store.profile} needed={needsAmount ? ['amount'] : []} />
        <Area label="Notes" placeholder="Anything worth remembering?" {...bind('note')} />
        <Save disabled={!filled} hint="Fill in at least one detail or a note." missing={[!meta.date && 'Date', needsAmount && !data.amount && 'Amount']}>Save entry</Save>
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
        <Area label="What's on your mind?" rows={5} autoFocus required {...bind('text')} />
        <Pick label="Mood" options={['Low', 'Okay', 'Good', 'Great']} {...bind('mood')} />
        <Text label="Tags" placeholder="work, idea" {...bind('tags')} />
        <Save missing={[!v.text.trim() && 'your note']}>Save note</Save>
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
        <input value={draft} placeholder={placeholder} aria-label={label} onChange={(e) => setDraft(e.target.value)} onBlur={add}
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
        <Duration label="Duration" {...bind('duration')} />
        <Pick label="Priority" options={[[1, 'P1 High'], [2, 'P2 Medium'], [3, 'P3 Low'], [0, 'None']]} required {...bind('priority')} />
        <Pick label="Reminder" options={REMINDERS} required {...bind('reminder')} />
        <Pick label="Repeat" options={REPEATS} required value={v.repeat} onChange={(x) => set('repeat', x)} />
        <Pick label="Category" options={catOptions()} required {...bind('cat')} />
        <Select label="Project" options={[['', 'No project'], ...store.projects.map((p) => [p.id, p.name])]} {...bind('projectId')} />
        <ListEditor label="Subtasks" placeholder="Add a step" items={v.subtasks ?? []} onChange={(x) => set('subtasks', x)} />
        <Area label="Notes" rows={2} {...bind('notes')} />
        <Text label="Attachment link" type="url" placeholder="https://…" {...bind('link')} />
        <Save missing={[!v.title.trim() && 'Title']}>{existing ? 'Save task' : 'Create task'}</Save>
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
        <Save missing={[!v.title.trim() && 'What you need to do']}>Add to today</Save>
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
            <Row key={t.id} cat={t.cat} title={t.title} sub={fmtDur(t.duration || 30)} trailing={<Icon name="plus" />}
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
        <Save missing={[!v.date && 'Date']}>Move it</Save>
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
        <Pick label="Category" options={[['work', 'Work'], ['health', 'Health'], ['social', 'Social'], ['home', 'Personal'], ...CATEGORIES.filter((c) => c.custom).map((c) => [c.id, c.name])]} required {...bind('cat')} />
        <Pick label="Reminder" options={REMINDERS} required {...bind('reminder')} />
        <Pick label="Repeat" options={REPEATS} required {...bind('repeat')} />
        <Area label="Description" rows={2} {...bind('desc')} />
        <Area label="Notes" rows={2} {...bind('notes')} />
        <Text label="Attachment link" type="url" placeholder="https://…" {...bind('link')} />
        <Save missing={[!v.title.trim() && 'Title', !v.date && 'Date', !v.start && 'Start time']}>Save event</Save>
      </Form>
    </Sheet>
  );
}

/* ------------------------------------------------------ goals, projects */

function GoalSheet({ id, cat: from }) {
  const store = useStore();
  const { close, notify } = useOverlay();
  const { profile } = store;
  const existing = store.goals.find((g) => g.id === id);
  const start = (cat) => {
    const first = cat ? goalKinds(cat, profile)[0] : null;
    return { cat: cat ?? '', type: first?.type ?? '', unit: first?.unit ?? '', frame: first?.frame ?? 'long' };
  };
  const [v, set, bind] = useForm(() => ({
    title: '', target: '', end: '', initial: '', milestones: [], projectId: '', start: todayISO(), ...start(from), ...existing,
  }));
  const kinds = v.cat ? [...goalKinds(v.cat, profile)] : [];
  let kind = kinds.find((k) => k.type === v.type && k.unit === v.unit);
  if (!kind && existing && existing.cat === v.cat) {
    // A goal made another way keeps how it was counted unless a new kind is chosen.
    kind = { id: 'current', label: `As now (${existing.unit || 'times'})`, type: existing.type, unit: existing.unit };
    kinds.unshift(kind);
  }
  const choose = (next) => { set('type', next.type); set('unit', next.unit); set('frame', next.frame ?? v.frame); };
  const unitText = v.unit === '€' ? profile.currency : v.unit;
  const submit = () => {
    // Changing what is measured drops the mapping carried over from the old app.
    const moved = existing && (existing.unit !== v.unit || existing.cat !== v.cat);
    store.save('goals', {
      ...v, title: v.title.trim(), target: Number(v.target), initial: Number(v.initial) || 0,
      ...(moved ? { key: undefined, scale: undefined, baseline: undefined } : null),
      ...(kind?.key ? { key: kind.key, scale: undefined } : null),
    });
    // A goal needs its category on screen, so that category is now tracked.
    if (!CAT[v.cat]?.custom && !profile.categories.includes(v.cat)) store.setProfile({ categories: [...profile.categories, v.cat] });
    close();
    if (!existing) notify(store.goals.length ? 'Goal created' : 'Your first goal is set', { body: 'Buddy will tell you if you are on pace.', mood: 'love' });
  };
  return (
    <Sheet title={existing ? 'Edit goal' : 'New goal'} onClose={close} tint="peach">
      <Form onSubmit={submit}>
        <Pick label="Category" needed required options={catOptions()} value={v.cat}
          onChange={(cat) => { const next = start(cat); set('cat', cat); set('type', next.type); set('unit', next.unit); set('frame', next.frame); }} />
        {!v.cat ? <p className="hint">Choose a category to see what you can aim for.</p> : (
          <>
            <Pick label="What to count" needed required value={kind?.id} options={kinds.map((k) => [k.id, k.label])} onChange={(x) => choose(kinds.find((k) => k.id === x))} />
            <Text label="Name your goal" placeholder={kind?.example} required {...bind('title')} />
            <Num label="Target" unit={unitText} needed {...bind('target')} />
            <Pick label="Time frame" options={[['week', 'Weekly'], ['month', 'Monthly'], ['long', 'Long-term']]} required {...bind('frame')} />
            {v.frame === 'long' && <Text label="End date" type="date" {...bind('end')} />}
            <Num label="Already done before today (optional)" unit={unitText} {...bind('initial')} />
            <ListEditor label="Milestones" placeholder="Add a milestone" items={v.milestones ?? []} onChange={(x) => set('milestones', x)} />
            <Select label="Linked project" options={[['', 'None'], ...store.projects.map((p) => [p.id, p.name])]} {...bind('projectId')} />
          </>
        )}
        <Save missing={[!v.cat && 'Category', v.cat && !v.title.trim() && 'Name', v.cat && !Number(v.target) && 'Target']}>{existing ? 'Save goal' : 'Create goal'}</Save>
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
        <Pick label="Area" options={[['work', 'Work'], ['sport', 'Sport'], ['learning', 'Learning'], ['finance', 'Finance'], ['health', 'Health'], ['home', 'Home'], ...CATEGORIES.filter((c) => c.custom).map((c) => [c.id, c.name])]} required {...bind('area')} />
        <Text label="Deadline" type="date" {...bind('deadline')} />
        <ListEditor label="Milestones" placeholder="Add a milestone" items={v.milestones ?? []} onChange={(x) => set('milestones', x)} />
        <Select label="Linked goal" options={[['', 'None'], ...store.goals.map((g) => [g.id, g.title])]} {...bind('goalId')} />
        <Save missing={[!v.name.trim() && 'Name']}>{existing ? 'Save project' : 'Create project'}</Save>
      </Form>
    </Sheet>
  );
}

/* ---------------------------------------------------------------- other */

function CheckinSheet({ id }) {
  const store = useStore();
  const { close, notify } = useOverlay();
  const existing = store.checkins.find((c) => c.id === id);
  const [v, , bind] = useForm(() => ({ title: '', cat: 'health', details: '', ...existing }));
  const submit = () => {
    store.save('checkins', { ...v, id, title: v.title.trim(), details: v.details.trim() });
    close();
    notify(existing ? 'Habit saved' : 'Habit added', { body: existing ? '' : 'Tap it to see its history.' });
  };
  return (
    <Sheet title={existing ? 'Edit habit' : 'New habit'} onClose={close} tint="mint">
      <Form onSubmit={submit}>
        <Text label="Habit or check-in" placeholder="Drink water" required autoFocus={!existing} {...bind('title')} />
        <Text label="Details or aim (optional)" placeholder="2 L a day, before lunch" {...bind('details')} />
        <Pick label="Category" options={catOptions()} required {...bind('cat')} />
        <Save missing={[!v.title.trim() && 'Habit']}>{existing ? 'Save habit' : 'Add habit'}</Save>
      </Form>
    </Sheet>
  );
}

function CategorySheet({ id, then, date }) {
  const store = useStore();
  const { close, open, notify } = useOverlay();
  const existing = store.categories.find((c) => c.id === id);
  const [v, set, bind] = useForm(() => ({
    name: '', icon: 'camera', color: ['teal', 'berry', 'slate'][store.categories.length % 3], unit: '', types: [], ...existing,
  }));
  const name = v.name.trim();
  const taken = CATEGORIES.some((c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase());
  const submit = () => {
    const saved = store.save('categories', { ...v, id, name, unit: v.unit.trim().toLowerCase(), archived: false });
    if (then === 'log') open('log', { cat: saved, date });
    else close();
    notify(existing ? 'Category saved' : 'Category added', { body: name });
  };
  const remove = () => open('confirm', {
    title: 'Remove category?', label: 'Remove', body: 'Its entries and goals stay in your history. It just stops being offered.',
    onConfirm: () => store.save('categories', { ...existing, archived: true }),
  });
  return (
    <Sheet title={existing ? 'Edit category' : 'New category'} onClose={close} tint={COLOURS[v.color]}>
      <Form onSubmit={submit}>
        <div className="preview" style={catVars(v.color)}>
          <span className="art icon-art"><Icon name={v.icon} size={34} /></span>
          <strong>{name || 'Your category'}</strong>
        </div>
        <Text label="Name" placeholder="Content, Music, Dog…" required maxLength={24} autoFocus={!existing} {...bind('name')} />
        <div className="field">
          <span>Icon</span>
          <div className="icon-grid" role="group" aria-label="Icon">
            {PICKABLE.map((i) => <button key={i} type="button" aria-label={i} aria-pressed={v.icon === i} onClick={() => set('icon', i)}><Icon name={i} size={20} /></button>)}
          </div>
        </div>
        <div className="field">
          <span>Colour</span>
          <div className="swatches" role="group" aria-label="Colour">
            {Object.keys(COLOURS).map((c) => <button key={c} type="button" aria-label={c} aria-pressed={v.color === c} style={catVars(c)} onClick={() => set('color', c)} />)}
          </div>
        </div>
        <Text label="What do you count? (optional)" placeholder="posts, songs, walks" maxLength={16} {...bind('unit')} />
        <ListEditor label="Types (optional)" placeholder="Reel, Story, Carousel…" items={(v.types ?? []).map((t) => ({ id: t, title: t }))}
          onChange={(items) => set('types', [...new Set(items.map((i) => i.title))])} />
        <Save missing={[!name && 'Name']} disabled={taken} hint="You already have a category with this name.">{existing ? 'Save category' : 'Create category'}</Save>
        {existing && <button type="button" className="btn danger-line block" onClick={remove}>Remove category</button>}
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
  ['habits', 'repeat', 'Habits'], ['planning', 'clock', 'Planning'], ['projects', 'folder', 'Projects'], ['goals', 'target', 'Goals'], ['insights', 'insights', 'Insights'],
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
  reschedule: RescheduleSheet, event: EventSheet, goal: GoalSheet, project: ProjectSheet, checkin: CheckinSheet, category: CategorySheet, confirm: ConfirmSheet,
  categories: CategoryFilterSheet, menu: MenuSheet,
};

export default function Sheets() {
  const { sheet } = useOverlay();
  if (!sheet) return null;
  const Component = SHEETS[sheet.type];
  const { key, type, ...props } = sheet;
  return <Component key={key} {...props} />;
}
