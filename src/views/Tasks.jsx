import { useState } from 'react';
import FollowUp from '../components/FollowUp';
import Icon from '../components/Icon';
import { Badge, CatIcon, Check, Empty, Page, Priority, Row, Section, Segmented, Summary, catVars } from '../components/ui';
import { CAT, fmtDur } from '../data/categories';
import { addDays, weekStart, dateRange } from '../lib/dates';
import { clock, isDone, isMissed, isRepeating, isSkipped, longDay, overdue, shortDay, tasksOn, toggleDone, toggleSkipped } from '../lib/model';
import { useOverlay } from '../lib/overlay';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';

export function TaskRow({ task, date }) {
  const store = useStore();
  const { go } = useRoute();
  const { today, profile } = store;
  const on = date || today;
  const done = isDone(task, on);
  const own = isRepeating(task) ? on : task.date;
  const skipped = isSkipped(task, own);
  const late = !isRepeating(task) && !done && !skipped && task.date && task.date < today;
  return (
    <div className={`task-row${done ? ' done' : ''}`}>
      <Check on={done} missed={skipped} label={`Mark ${task.title} done`} onClick={() => store.save('tasks', toggleDone(task, on))} />
      <span className="rule" style={catVars(task.cat)} />
      <div className="agenda-main">
      <button className="agenda-text" onClick={() => go('task', { id: task.id, date: isRepeating(task) ? on : undefined })}>
        <span><strong>{task.title}</strong></span>
        <span className="meta">
          {late && <small className="late">{shortDay(task.date, today)}</small>}
          {!late && task.date && task.date !== today && !isRepeating(task) && <small>{shortDay(task.date, today)}</small>}
          {task.time && <small>{clock(task.time, profile.timeFormat)}</small>}
          {isRepeating(task) && <small>Repeats {task.repeat}</small>}
          <Badge cat={task.cat} /><Priority value={task.priority} />
        </span>
      </button>
      <FollowUp task={task} date={own} />
      </div>
      <CatIcon cat={task.cat} />
    </div>
  );
}

const Group = ({ title, action, onAction, items, date }) => (items.length ? (
  <Section title={title} action={action} onAction={onAction}>
    <div className="card flush">{items.map((t) => <TaskRow key={t.id} task={t} date={date} />)}</div>
  </Section>
) : null);

export default function Tasks() {
  const store = useStore();
  const { tasks, projects, today } = store;
  const { open } = useOverlay();
  const { route, go } = useRoute();
  const [tab, setTab] = useState(route.tab ?? 'all');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');

  const found = tasks.filter((t) => t.title.toLowerCase().includes(search.trim().toLowerCase()));
  const todays = tasksOn(tasks, today);
  const week = dateRange(weekStart(today), addDays(weekStart(today), 6)).reduce((n, d) => n + tasksOn(tasks, d).length, 0);
  const late = overdue(found, today);
  const inbox = found.filter((t) => !t.date && !t.done && !t.notDone);
  const skippedList = found.filter((t) => !isRepeating(t) && t.notDone).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const todayList = tasksOn(found, today).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const upcoming = found.filter((t) => !isRepeating(t) && !t.done && !t.notDone && t.date > today).sort((a, b) => a.date.localeCompare(b.date));
  const recurring = found.filter(isRepeating);
  const done = [...found.filter((t) => !isRepeating(t) && t.done), ...found.filter((t) => isRepeating(t) && isDone(t, today))]
    .sort((a, b) => (b.doneAt ?? today).localeCompare(a.doneAt ?? today));

  const capture = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    store.save('tasks', { title: draft.trim(), date: '', time: '', duration: 30, priority: 0, repeat: 'none', cat: 'work', subtasks: [] });
    setDraft('');
  };

  return (
    <Page tint="sky" title="Tasks" sub="Capture first, organise when ready." action={<button className="round" aria-label="New task" onClick={() => open('task')}><Icon name="plus" /></button>}>
      <Segmented options={[['all', 'All'], ['inbox', 'Inbox'], ['recurring', 'Recurring'], ['done', 'Done']]} value={tab} onChange={setTab} />

      {tab === 'all' && tasks.length > 0 && (
        <Summary items={[
          [`${todays.filter((t) => isDone(t, today)).length}/${todays.length}`, 'Done today', 'check', 'sky'],
          [overdue(tasks, today).length + todays.filter((t) => isMissed(t, today)).length, 'Overdue', 'flag', 'pink'],
          [week, 'This week', 'chart', 'mint'],
        ]} />
      )}

      {tasks.length > 0 && (
        <div className="input-icon"><Icon name="search" size={16} /><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tasks" aria-label="Search tasks" /></div>
      )}
      <form className="add-row card" onSubmit={capture}>
        <button type="submit" className="icon-btn" aria-label="Capture"><Icon name="plus" /></button>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Quick capture to inbox…" aria-label="Quick capture" />
      </form>

      {tab === 'all' && (!tasks.length ? (
        <Empty mood="confused" title="No tasks yet" body="Write down the first thing on your mind. You can give it a time later." button="Add your first task" onClick={() => open('task')} />
      ) : (
        <>
          <Group title="Overdue" items={late} />
          <Group title="Today" action="Plan my day" onAction={() => go('planning', { tab: 'plan' })} items={todayList} />
          <Group title="Upcoming" items={upcoming} />
          <Group title="Inbox" items={inbox} />
          {projects.length > 0 && !search && (
            <Section title="Categories and projects" action="Open" onAction={() => go('projects')}>
              <div className="card flush list">
                {projects.map((p) => (
                  <Row key={p.id} cat={CAT[p.area] ? p.area : 'work'} title={p.name}
                    sub={`${tasks.filter((t) => t.projectId === p.id && !t.done).length} open tasks${p.deadline ? ` · due ${shortDay(p.deadline, today)}` : ''}`}
                    onClick={() => go('project', { id: p.id })} />
                ))}
              </div>
            </Section>
          )}
          {!late.length && !todayList.length && !upcoming.length && !inbox.length && <p className="quiet card">{search ? 'No task matches your search.' : 'All done. Nothing waiting.'}</p>}
        </>
      ))}

      {tab === 'inbox' && (inbox.length ? <Group items={inbox} />
        : <Empty mood="happy" title="Your inbox is clear" body="Quick captures wait here until you give them a time." button="Capture something" onClick={() => open('task', { date: '' })} />)}
      {tab === 'recurring' && (recurring.length ? <Group items={recurring} />
        : <Empty mood="neutral" title="Nothing on repeat" body="Rent, the gym, watering plants: set it once and Buddy reminds you." button="Add a repeating task" onClick={() => open('task', { preset: { repeat: 'weekly' } })} />)}
      {tab === 'done' && (done.length || skippedList.length ? <><Group title={skippedList.length ? 'Completed' : undefined} items={done} /><Group title="Not completed" items={skippedList} /></>
        : <Empty mood="thinking" title="Nothing finished yet" body="Every task you tick off will collect here." />)}
    </Page>
  );
}

/* --------------------------------------------------------------- details */

const Facts = ({ rows }) => (
  <dl className="card flush facts">
    {rows.filter((r) => r[2]).map(([icon, label, value]) => (
      <div key={label}><dt><Icon name={icon} size={15} /> {label}</dt><dd>{value}</dd></div>
    ))}
  </dl>
);

const Note = ({ title, text }) => (text ? <Section title={title}><p className="card">{text}</p></Section> : null);
const Attachment = ({ link }) => (link ? (
  <Section title="Attachment"><a className="card list-row" href={/^https?:/i.test(link) ? link : undefined} target="_blank" rel="noreferrer"><Icon name="link" /><span className="grow"><strong>{link.replace(/^https?:\/\//, '')}</strong></span></a></Section>
) : null);
const Gone = () => <Page back="tasks" title="Not found"><p className="quiet card">This item no longer exists.</p></Page>;

const reminderText = (r) => ({ none: 'None', 10: '10 min before', 30: '30 min before', 60: '1 hour before', 1440: '1 day before' })[r] ?? 'None';
const priorityText = (p) => ({ 1: 'High', 2: 'Medium', 3: 'Low' })[p];

export function TaskDetail() {
  const store = useStore();
  const { today, profile, tasks, projects, remove, restore } = store;
  const { open, notify } = useOverlay();
  const { route, go, back } = useRoute();
  const task = tasks.find((t) => t.id === route.id);
  if (!task) return <Gone />;
  const on = isRepeating(task) ? route.date ?? today : task.date || today;
  const done = isDone(task, on);
  const skipped = isSkipped(task, on);
  const missed = isMissed(task, on);
  const project = projects.find((p) => p.id === task.projectId);
  const flipSub = (id) => store.save('tasks', { ...task, subtasks: task.subtasks.map((s) => (s.id === id ? { ...s, done: !s.done } : s)) });
  const del = () => open('confirm', {
    title: 'Delete task?', body: `“${task.title}” will be removed.`,
    onConfirm: () => { back(); remove('tasks', task.id); notify('Task deleted', { mood: 'neutral', action: 'Undo', onAction: () => restore('tasks', task.id) }); },
  });

  return (
    <Page tint="lilac" back="tasks" title="Task" wide>
      <div className="detail-title">
        <Check on={done} missed={skipped} label="Mark done" onClick={() => store.save('tasks', toggleDone(task, on))} />
        <div>
          <h2>{task.title}</h2>
          <p><Badge cat={task.cat} /> <Priority value={task.priority} /> <em className={`tag${missed || skipped ? ' missed' : ''}`}>{done ? 'Done' : skipped ? 'Not completed' : missed ? (on < today ? 'Overdue' : 'Time passed') : 'Not done'}</em></p>
        </div>
      </div>
      <Facts rows={[
        ['calendar', 'Date and time', task.date ? `${shortDay(task.date, today)}${task.time ? ` · ${clock(task.time, profile.timeFormat)}` : ''}` : 'Inbox'],
        ['clock', 'Duration', fmtDur(task.duration || 30)],
        ['flag', 'Priority', priorityText(task.priority) ?? 'None'],
        ['bell', 'Reminder', reminderText(task.reminder)],
        ['refresh', 'Repeat', isRepeating(task) ? task.repeat : 'Never'],
        ['folder', 'Project', project?.name],
      ]} />
      <Note title="Description" text={task.desc} />
      {task.subtasks?.length > 0 && (
        <Section title="Subtasks">
          <div className="card flush">
            {task.subtasks.map((s) => (
              <div key={s.id} className="check-row"><Check on={s.done} label={s.title} onClick={() => flipSub(s.id)} /><span className={s.done ? 'struck' : ''}>{s.title}</span></div>
            ))}
          </div>
        </Section>
      )}
      <Note title="Notes" text={task.notes} />
      <Attachment link={task.link} />
      <button className="btn primary block" onClick={() => go('planning', { tab: 'focus', task: task.id })}>Start focus timer</button>
      <button className="btn block" onClick={() => store.save('tasks', toggleDone(task, on))}>{done ? 'Mark not done' : 'Mark complete'}</button>
      {(missed || skipped) && <button className="btn block" onClick={() => store.save('tasks', toggleSkipped(task, on))}>{skipped ? 'Undo “not completed”' : 'Mark as not completed'}</button>}
      <button className="btn block" onClick={() => open('task', { id: task.id })}>Edit</button>
      <button className="link center-self" onClick={() => open('reschedule', { kind: 'tasks', id: task.id, from: on })}>Reschedule</button>
      <button className="btn danger-line block" onClick={del}>Delete task</button>
    </Page>
  );
}

export function EventDetail() {
  const store = useStore();
  const { today, profile, events, remove, restore } = store;
  const { open, notify } = useOverlay();
  const { route, back } = useRoute();
  const e = events.find((x) => x.id === route.id);
  if (!e) return <Gone />;
  const del = () => open('confirm', {
    title: 'Delete event?', body: `“${e.title}” will be removed.`,
    onConfirm: () => { back(); remove('events', e.id); notify('Event deleted', { mood: 'neutral', action: 'Undo', onAction: () => restore('events', e.id) }); },
  });
  return (
    <Page tint="sky" back="calendar" title="Event" wide>
      <div className="detail-title">
        <div>
          <h2>{e.title}</h2>
          <p><Badge cat={e.cat} /> <em className="tag">{e.attended ? 'Attended' : e.date < today && !isRepeating(e) ? 'Past' : 'Upcoming'}</em></p>
        </div>
      </div>
      <Facts rows={[
        ['calendar', 'Date', longDay(e.date)],
        ['clock', 'Time', e.start ? `${clock(e.start, profile.timeFormat)}${e.end ? ` – ${clock(e.end, profile.timeFormat)}` : ''}` : 'All day'],
        ['home', 'Location', e.location],
        ['user', 'With', e.withWho],
        ['bell', 'Reminder', reminderText(e.reminder)],
        ['refresh', 'Repeat', isRepeating(e) ? e.repeat : 'Never'],
        ['link', 'Source', e.source],
      ]} />
      <Note title="Description" text={e.desc} />
      <Note title="Notes" text={e.notes} />
      <Attachment link={e.link} />
      <button className="btn primary block" onClick={() => store.save('events', { ...e, attended: !e.attended })}>{e.attended ? 'Mark as not attended' : 'Mark as attended'}</button>
      <button className="btn block" onClick={() => open('event', { id: e.id })}>Edit</button>
      <button className="link center-self" onClick={() => open('reschedule', { kind: 'events', id: e.id })}>Reschedule</button>
      <button className="btn danger-line block" onClick={del}>Delete event</button>
    </Page>
  );
}
