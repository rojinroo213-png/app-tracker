import { useState } from 'react';
import Icon from '../components/Icon';
import { Bars } from '../components/charts';
import { Badge, Chips, Empty, Page, Priority, Row, Segmented, Summary, catVars } from '../components/ui';
import { CATEGORIES, fmtDur } from '../data/categories';
import { addDays, addMonths, monthGrid, parse, startOfMonth, endOfMonth, weekStart, weekdayNames, dateRange } from '../lib/dates';
import { useExternalEvents } from '../lib/hooks';
import { between, clock, dayItems, isMissed, longDay, shortDay } from '../lib/model';
import { useOverlay } from '../lib/overlay';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';

export default function Calendar() {
  const store = useStore();
  const { today, profile, sessions, tasks } = store;
  const { open } = useOverlay();
  const { route, go } = useRoute();
  const external = useExternalEvents();
  const [mode, setMode] = useState(route.mode ?? 'month');
  const [date, setDate] = useState(route.date ?? today);
  const [kind, setKind] = useState('all');
  const [hidden, setHidden] = useState([]); // hidden rather than shown, so a new category appears by itself
  const ids = CATEGORIES.map((c) => c.id);
  const cats = ids.filter((id) => !hidden.includes(id));
  const setCats = (list) => setHidden(ids.filter((id) => !list.includes(id)));

  const itemsOn = (d) => dayItems(store, external, d).filter((i) => (kind === 'all' || i.kind === kind || (kind === 'event' && i.kind === 'external'))
    && (!i.cat || !hidden.includes(i.cat)));

  const range = mode === 'day' ? [date, date]
    : mode === 'week' ? [weekStart(date), addDays(weekStart(date), 6)]
      : mode === 'month' ? [startOfMonth(date), endOfMonth(date)] : [today, addDays(today, 30)];
  const days = dateRange(...range);
  const byDay = new Map(days.map((d) => [d, itemsOn(d)]));
  const all = [...byDay.values()].flat();
  const count = (k) => all.filter((i) => (k === 'event' ? i.kind === 'event' || i.kind === 'external' : i.kind === k)).length;
  const nothing = !store.events.length && !external.length && !tasks.length;
  const step = (n) => setDate(mode === 'month' ? addMonths(date, n) : addDays(date, n * (mode === 'week' ? 7 : 1)));

  const card = (i, d) => (
    <button key={`${i.id}${d}`} className={`card event-card${i.done && i.kind === 'task' ? ' done' : ''}`} style={catVars(i.cat || 'work')}
      onClick={() => (i.kind === 'activity' ? go('history', { date: d, cat: i.cat }) : i.kind !== 'external' && go(i.kind, { id: i.id, date: d }))}>
      <span>
        <small>{i.time ? `${clock(i.time, profile.timeFormat)}${i.end ? ` – ${clock(i.end, profile.timeFormat)}` : ''}` : 'Any time'}</small>
        <Badge cat={i.cat} /><Priority value={i.priority} />
      </span>
      <strong>{i.title}</strong>
      {i.sub && <small>{i.sub}</small>}
      {i.kind === 'task' && (i.skipped || isMissed(i.ref, d)) && <em className="tag missed">{i.skipped ? 'Not completed' : 'Time passed'}</em>}
    </button>
  );

  const list = (d) => (byDay.get(d)?.length ? byDay.get(d).map((i) => card(i, d))
    : <Empty mood="happy" title="Nothing planned" body="A free day. Add something if you like." button="Add event or task" onClick={() => open('add', { date: d })} />);

  const stepper = (label) => (
    <div className="split stepper">
      <button className="icon-btn" aria-label="Previous" onClick={() => step(-1)}><Icon name="back" size={16} /></button>
      <button className="link plain" onClick={() => setDate(today)}>{label}</button>
      <button className="icon-btn" aria-label="Next" onClick={() => step(1)}><Icon name="chevron" size={16} /></button>
    </div>
  );

  return (
    <Page tint="mint" title="Calendar" sub="Scheduled events and planned tasks."
      action={<button className="round" aria-label="Filter categories" onClick={() => open('categories', { value: cats, onChange: setCats })}><Icon name="filter" /></button>}>
      <Segmented options={[['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['agenda', 'Agenda']]} value={mode} onChange={setMode} />
      <Summary items={[[count('event'), 'Events', 'calendar', 'sky'], [count('task'), 'Tasks', 'check', 'lilac'], [count('activity'), 'Logged', 'chart', 'mint']]} />
      <Chips value={kind} onChange={(k) => (k === 'all' && kind === 'all' ? open('categories', { value: cats, onChange: setCats }) : setKind(k))}
        options={[['all', cats.length === ids.length ? 'All' : `Categories (${cats.length})`], ['event', 'Events'], ['task', 'Tasks'], ['activity', 'Activities']]} />

      {nothing && <Empty mood="happy" tint="mint" title="Your calendar is open" body="Events and tasks you schedule appear here. You can also bring in Google or Apple Calendar." button="Add event or task" onClick={() => open('add', { date })}>
        <button className="link" onClick={() => go('settings', { section: 'connections' })}>Connect a calendar</button>
      </Empty>}

      <div className={mode === 'month' ? 'split-view' : ''}>
        {mode === 'month' && (
          <>
            <div className="card">
              {stepper(parse(date).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }))}
              <div className="month-grid head">{weekdayNames().map((d) => <span key={d}>{d}</span>)}</div>
              <div className="month-grid">
                {monthGrid(date).map((d) => {
                  const items = byDay.get(d) ?? [];
                  return (
                    <button key={d} aria-pressed={d === date} className={`${d.slice(0, 7) !== date.slice(0, 7) ? 'out' : ''}${d === today ? ' today' : ''}`}
                      aria-label={`${longDay(d)}, ${items.length} items`} onClick={() => setDate(d)}>
                      {parse(d).getDate()}
                      <span className="dots">{items.slice(0, 3).map((i) => <i key={i.id} style={catVars(i.cat || 'work')} />)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="stack">
              <div><h2>{longDay(date)}</h2><small className="muted">{(byDay.get(date) ?? itemsOn(date)).length} items</small></div>
              {(byDay.get(date) ?? []).map((i) => card(i, date))}
              {!byDay.get(date)?.length && <p className="quiet card">Nothing on this day.</p>}
            </div>
          </>
        )}

        {mode === 'week' && (
          <div className="stack">
            {stepper(`${shortDay(range[0], '')} – ${shortDay(range[1], '')}`)}
            <div className="week plain">
              {days.map((d) => (
                <button key={d} aria-pressed={d === date} className={byDay.get(d).length ? 'has' : ''} onClick={() => setDate(d)}>
                  <small>{parse(d).toLocaleDateString('en-GB', { weekday: 'short' })}</small><strong>{parse(d).getDate()}</strong>
                </button>
              ))}
            </div>
            {sessions.length > 0 && (
              <div className="card">
                <div className="split"><strong>Focus hours this week</strong><strong>{Math.round(between(sessions, ...range).reduce((a, s) => a + s.minutes, 0) / 6) / 10} h</strong></div>
                <Bars cat="work" unit="h" data={days.map((d) => ({ label: 'SMTWTFS'[parse(d).getDay()], value: Math.round(sessions.filter((s) => s.date === d).reduce((a, s) => a + s.minutes, 0) / 6) / 10 }))} />
              </div>
            )}
            {days.filter((d) => byDay.get(d).length).map((d) => (
              <div key={d} className="stack-s">
                <h3 className="day-head">{d === today ? 'Today · ' : ''}{parse(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })}</h3>
                {byDay.get(d).map((i) => card(i, d))}
              </div>
            ))}
            {!all.length && <Empty mood="neutral" title="A free week" body="Nothing is scheduled. Enjoy it, or plan something." button="Add event or task" onClick={() => open('add', { date })} />}
          </div>
        )}

        {mode === 'day' && (
          <div className="stack">
            {stepper(longDay(date))}
            {list(date)}
          </div>
        )}

        {mode === 'agenda' && (
          <div className="stack">
            {days.filter((d) => byDay.get(d).length).map((d) => (
              <div key={d} className="stack-s">
                <h3 className="day-head">{shortDay(d, today)}</h3>
                {byDay.get(d).map((i) => card(i, d))}
              </div>
            ))}
            {!all.length && <Empty mood="confused" title="No upcoming plans" body="The next 30 days are empty." button="Add event or task" onClick={() => open('add')} />}
          </div>
        )}
      </div>

      {mode !== 'month' && tasks.some((t) => !t.date && !t.done && !t.notDone) && (
        <section className="section">
          <div className="section-head"><h2>Unscheduled</h2><button className="link" onClick={() => go('planning', { tab: 'plan' })}>Plan my day</button></div>
          <div className="card flush list">
            {tasks.filter((t) => !t.date && !t.done && !t.notDone).map((t) => <Row key={t.id} cat={t.cat} title={t.title} sub={`${fmtDur(t.duration || 30)} · tap to open`} onClick={() => go('task', { id: t.id })} />)}
          </div>
        </section>
      )}

      {!nothing && <button className="btn primary block" onClick={() => open('add', { date })}>Add event or task</button>}
      <button className="btn block" onClick={() => go('settings', { section: 'connections' })}>Sync calendar</button>
    </Page>
  );
}
