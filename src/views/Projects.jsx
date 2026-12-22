import { useState } from 'react';
import Icon from '../components/Icon';
import { Art, Bar, Check, Empty, Page, Row, Section, Segmented, Summary, catVars } from '../components/ui';
import { CAT, CATEGORIES } from '../data/categories';
import { addDays } from '../lib/dates';
import { daysBetween, goalStatus, shortDay } from '../lib/model';
import { useOverlay } from '../lib/overlay';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { uid } from '../lib/state';
import { TaskRow } from './Tasks';

export const projectProgress = (p, tasks) => {
  const mine = tasks.filter((t) => t.projectId === p.id);
  const total = mine.length + (p.milestones?.length ?? 0);
  const done = mine.filter((t) => t.done).length + (p.milestones?.filter((m) => m.done).length ?? 0);
  return { pct: total ? Math.round((done / total) * 100) : 0, tasks: mine, open: mine.filter((t) => !t.done).length };
};

const areaCat = (p) => (CAT[p.area] ? p.area : 'work');

export default function Projects() {
  const { projects, tasks, logs, today, profile } = useStore();
  const { open } = useOverlay();
  const { route, go } = useRoute();
  const [tab, setTab] = useState(route.tab ?? 'projects');
  const stats = projects.map((p) => [p, projectProgress(p, tasks)]);

  return (
    <Page tint="lilac" title="Projects and areas" sub="Bigger things, broken into steps."
      action={<button className="round" aria-label="New project" onClick={() => open('project')}><Icon name="plus" /></button>}>
      <Segmented options={[['projects', 'Projects'], ['areas', 'Life areas']]} value={tab} onChange={setTab} />
      {tab === 'projects' ? (projects.length ? (
        <>
          <Summary items={[
            [stats.filter(([, s]) => s.pct < 100).length, 'Active', 'folder', 'lilac'],
            [stats.reduce((a, [, s]) => a + s.open, 0), 'Open tasks', 'check', 'sky'],
            [projects.filter((p) => p.deadline && p.deadline <= addDays(today, 30)).length, 'Due soon', 'clock', 'peach'],
          ]} />
          <div className="card-grid">
            {stats.map(([p, s]) => (
              <button key={p.id} className="card progress-card" style={catVars(areaCat(p))} onClick={() => go('project', { id: p.id })}>
                <span className="row">
                  <span className="cat-icon"><Icon name={CAT[areaCat(p)].icon} size={17} /></span>
                  <span className="grow"><strong>{p.name}</strong><small>{s.tasks.length} task{s.tasks.length === 1 ? '' : 's'}</small></span>
                  <b>{s.pct}%</b>
                </span>
                <Bar pct={s.pct} cat={areaCat(p)} />
                <small><Icon name="calendar" size={12} /> {p.deadline ? `Due ${shortDay(p.deadline, today)}` : 'No deadline'}</small>
              </button>
            ))}
          </div>
          <button className="btn block" onClick={() => open('project')}>New project</button>
        </>
      ) : (
        <Empty mood="mindblown" tint="lilac" title="No projects yet" body="Take something big and break it into small steps." button="Create a project" onClick={() => open('project')} />
      )) : (
        <div className="areas">
          {CATEGORIES.filter((c) => profile.categories.includes(c.id)).map((c) => (
            <button key={c.id} className="card area" style={catVars(c.id)} onClick={() => go('insight', { cat: c.id })}>
              <Art name={c.id} size={76} />
              <strong>{c.short || c.name}</strong>
              <small>{logs.filter((l) => l.cat === c.id).length} entries</small>
            </button>
          ))}
        </div>
      )}
    </Page>
  );
}

export function ProjectDetail() {
  const store = useStore();
  const { projects, tasks, goals, logs, today, remove, restore } = store;
  const { open, notify } = useOverlay();
  const { route, go, back } = useRoute();
  const [draft, setDraft] = useState('');
  const p = projects.find((x) => x.id === route.id);
  if (!p) return <Page back="projects" title="Not found"><p className="quiet card">This project no longer exists.</p></Page>;
  const s = projectProgress(p, tasks);
  const goal = goals.find((g) => g.id === p.goalId);
  const days = p.deadline ? daysBetween(today, p.deadline) : null;
  const setMilestones = (milestones) => store.save('projects', { ...p, milestones });
  const addMilestone = (e) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setMilestones([...(p.milestones ?? []), { id: uid('ms'), title: draft.trim(), done: false }]);
    setDraft('');
  };

  return (
    <Page tint="lilac" back="projects" title="Project" wide>
      <div className="card progress-card" style={catVars(areaCat(p))}>
        <h2>{p.name}</h2>
        {p.outcome && <p className="muted">{p.outcome}</p>}
        <p className="huge">{s.pct}%</p>
        <Bar pct={s.pct} cat={areaCat(p)} />
        <small>{s.tasks.length - s.open} of {s.tasks.length} tasks{days != null ? ` · ${days < 0 ? `${-days} days over` : `${days} days left`}` : ''}</small>
      </div>
      <Section title="Milestones">
        <div className="card flush">
          {(p.milestones ?? []).map((m) => (
            <div key={m.id} className="check-row">
              <Check on={m.done} label={m.title} onClick={() => setMilestones(p.milestones.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)))} />
              <span className={`grow${m.done ? ' struck' : ''}`}>{m.title}</span>
              <button className="icon-btn" aria-label={`Remove ${m.title}`} onClick={() => setMilestones(p.milestones.filter((x) => x.id !== m.id))}><Icon name="close" size={13} /></button>
            </div>
          ))}
          <form className="add-row inline" onSubmit={addMilestone}>
            <button type="submit" className="icon-btn" aria-label="Add milestone"><Icon name="plus" /></button>
            <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a milestone" aria-label="New milestone" />
          </form>
        </div>
      </Section>
      <Section title="Related tasks">
        {s.tasks.length ? <div className="card flush">{s.tasks.map((t) => <TaskRow key={t.id} task={t} />)}</div> : <p className="quiet card">No tasks yet. Add one to give this project a first step.</p>}
      </Section>
      {goal && (
        <Section title="Linked goal">
          <div className="card flush"><Row cat={goal.cat} title={goal.title} sub={`${goalStatus(goal, logs, today).pct}%`} onClick={() => go('goal', { id: goal.id })} /></div>
        </Section>
      )}
      <button className="btn primary block" onClick={() => open('task', { date: '', preset: { projectId: p.id, cat: areaCat(p) } })}>Add task</button>
      <button className="btn block" onClick={() => open('project', { id: p.id })}>{goal ? 'Edit project' : 'Edit or link a goal'}</button>
      <button className="btn danger-line block" onClick={() => open('confirm', {
        title: 'Delete project?', body: 'Its tasks stay, without a project.',
        onConfirm: () => { back(); remove('projects', p.id); notify('Project deleted', { mood: 'neutral', action: 'Undo', onAction: () => restore('projects', p.id) }); },
      })}>Delete project</button>
    </Page>
  );
}
