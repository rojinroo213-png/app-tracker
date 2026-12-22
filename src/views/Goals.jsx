import { useState } from 'react';
import Icon from '../components/Icon';
import { Bar, Check, Empty, Page, Row, Section, Segmented, Summary, catVars } from '../components/ui';
import { CAT } from '../data/categories';
import { daysBetween, goalRange, goalStatus, shortDay } from '../lib/model';
import { useOverlay } from '../lib/overlay';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';

const unitText = (unit, profile) => (unit === '€' ? profile.currency : unit);

export default function Goals() {
  const { goals, logs, today, profile } = useStore();
  const { open } = useOverlay();
  const { route, go } = useRoute();
  const [tab, setTab] = useState(route.tab ?? 'long');
  const all = goals.map((g) => [g, goalStatus(g, logs, today)]);
  const active = all.filter(([, s]) => !s.done);
  const shown = tab === 'done' ? all.filter(([, s]) => s.done) : active.filter(([g]) => g.frame === tab);
  const average = active.length ? Math.round(active.reduce((a, [, s]) => a + s.pct, 0) / active.length) : 0;

  const empty = {
    long: <Empty mood="thinking" tint="peach" title={goals.length ? 'No long-term goals' : 'No goals yet'} body="Pick one thing to move toward. Buddy keeps track of the pace." button={goals.length ? 'New goal' : 'Set your first goal'} onClick={() => open('goal')} />,
    month: <Empty mood="neutral" tint="peach" title="No monthly goals" body="Something to finish before the month ends." button="New goal" onClick={() => open('goal')} />,
    week: <Empty mood="confused" tint="peach" title="No weekly goals" body="Three workouts, two chapters, one call home." button="New goal" onClick={() => open('goal')} />,
    done: <Empty mood="neutral" tint="peach" title="Nothing finished yet" body="Every finished goal stays here." />,
  };

  return (
    <Page tint="peach" title="Goals" sub="What you are moving toward." action={<button className="round" aria-label="New goal" onClick={() => open('goal')}><Icon name="plus" /></button>}>
      <Segmented options={[['long', 'Long-term'], ['month', 'Monthly'], ['week', 'Weekly'], ['done', 'Done']]} value={tab} onChange={setTab} />
      {goals.length > 0 && tab !== 'done' && (
        <Summary items={[
          [`${average}%`, 'Average', 'target', 'peach'],
          [active.filter(([, s]) => !s.behind).length, 'On track', 'check', 'mint'],
          [active.filter(([, s]) => s.behind).length, 'Behind', 'clock', 'pink'],
        ]} />
      )}
      {tab === 'done' && shown.length > 0 && <Empty mood="love" tint="pink" title="You did it!" body="Every finished goal stays here." />}
      {shown.length ? (
        <div className="card-grid">
          {shown.map(([g, s]) => (
            <button key={g.id} className="card progress-card" style={catVars(g.cat)} onClick={() => go('goal', { id: g.id })}>
              <span className="row">
                <span className="cat-icon"><Icon name={CAT[g.cat]?.icon ?? 'target'} size={17} /></span>
                <span className="grow"><strong>{g.title}</strong><small>{s.value.toLocaleString()} of {s.target.toLocaleString()} {unitText(g.unit, profile)}</small></span>
                <b>{s.pct}%</b>
              </span>
              <Bar pct={s.pct} cat={g.cat} />
              <small>{s.note}{g.frame === 'long' && g.end ? ` · ends ${shortDay(g.end, today)}` : ''}</small>
            </button>
          ))}
        </div>
      ) : empty[tab]}
      {shown.length > 0 && tab !== 'done' && <button className="btn block" onClick={() => open('goal')}>New goal</button>}
    </Page>
  );
}

export function GoalDetail() {
  const store = useStore();
  const { goals, logs, projects, today, profile, remove, restore } = store;
  const { open, notify } = useOverlay();
  const { route, go, back } = useRoute();
  const g = goals.find((x) => x.id === route.id);
  if (!g) return <Page back="goals" title="Not found"><p className="quiet card">This goal no longer exists.</p></Page>;
  const s = goalStatus(g, logs, today);
  const project = projects.find((p) => p.id === g.projectId);
  const unit = unitText(g.unit, profile);
  const [from, to] = goalRange(g, today);
  let pace = s.done ? 'Goal reached. Well done.' : `${s.note}.`;
  if (!s.done && !['under', 'reach', 'maintain'].includes(g.type) && to < '9999') {
    const weeks = Math.max(1, daysBetween(today, to) / 7);
    pace = to < today ? 'The end date has passed.' : `${Math.round((s.target - s.value) * 10) / 10} ${unit} left · about ${Math.ceil(((s.target - s.value) / weeks) * 10) / 10} ${unit} a week keeps you on pace.`;
  }
  const cat = CAT[g.cat];
  const recent = logs.filter((l) => l.cat === g.cat && l.date >= from && l.date <= to).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

  return (
    <Page tint="peach" back="goals" title="Goal" wide>
      <div className="card progress-card" style={catVars(g.cat)}>
        <h2>{g.title}</h2>
        <p className="huge">{s.value.toLocaleString()} <small>of {s.target.toLocaleString()} {unit}</small></p>
        <span className="split"><Bar pct={s.pct} cat={g.cat} /><b>{s.pct}%</b></span>
        <p>{pace}</p>
      </div>
      {g.milestones?.length > 0 && (
        <Section title="Milestones">
          <div className="card flush">
            {g.milestones.map((m) => (
              <div key={m.id} className="check-row">
                <Check on={m.done} label={m.title} onClick={() => store.save('goals', { ...g, milestones: g.milestones.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)) })} />
                <span className={m.done ? 'struck' : ''}>{m.title}</span>
              </div>
            ))}
          </div>
        </Section>
      )}
      {project && (
        <Section title="Linked">
          <div className="card flush"><Row icon="folder" cat={CAT[project.area] ? project.area : 'work'} title={project.name} sub="Project" onClick={() => go('project', { id: project.id })} /></div>
        </Section>
      )}
      {recent.length > 0 && (
        <Section title="Counted from">
          <div className="card flush list">{recent.map((l) => <Row key={l.id} cat={l.cat} title={l.title} sub={`${shortDay(l.date, today)} · ${cat.value(l.data, profile)}`} onClick={() => open('log', { cat: l.cat, id: l.id })} />)}</div>
        </Section>
      )}
      <button className="btn primary block" onClick={() => open('log', { cat: g.cat })}>Log progress</button>
      <button className="btn block" onClick={() => go('insight', { cat: g.cat })}>See {cat.name.toLowerCase()} insights</button>
      <button className="btn block" onClick={() => open('goal', { id: g.id })}>Edit goal</button>
      <button className="link center-self" onClick={() => store.save('goals', { ...g, done: !g.done })}>{g.done ? 'Reopen goal' : 'Mark as finished'}</button>
      <button className="btn danger-line block" onClick={() => open('confirm', {
        title: 'Delete goal?', body: 'Your logs are kept.',
        onConfirm: () => { back(); remove('goals', g.id); notify('Goal deleted', { mood: 'neutral', action: 'Undo', onAction: () => restore('goals', g.id) }); },
      })}>Delete goal</button>
    </Page>
  );
}
