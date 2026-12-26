import { useState } from 'react';
import Icon from '../components/Icon';
import { Area, Text } from '../components/fields';
import { Badge, Check, Empty, Page, Row, Section, Summary, catVars } from '../components/ui';
import { CAT } from '../data/categories';
import { addDays, addMonths, monthGrid, parse, startOfMonth, weekStart, weekdayNames } from '../lib/dates';
import { habitStats, useChecks } from '../lib/habits';
import { longDay, shortDay } from '../lib/model';
import { useOverlay } from '../lib/overlay';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';

const HabitIcon = ({ cat }) => (
  <span className="cat-icon" style={catVars(cat)}><Icon name={CAT[cat]?.icon ?? 'check'} size={17} /></span>
);

/** One card per habit. */
export default function Habits() {
  const store = useStore();
  const { checkins, checks, today } = store;
  const { open } = useOverlay();
  const { go } = useRoute();
  const { isOn, flip } = useChecks(store);
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(today), i));

  return (
    <Page tint="mint" title="Habits" sub="One card for each, with its own history."
      action={<button className="round" aria-label="New habit" onClick={() => open('checkin')}><Icon name="plus" /></button>}>
      {!checkins.length ? (
        <Empty mood="happy" tint="mint" title="No habits yet" body="Water, stretching, ten minutes of Italian. Add one and tick it each day." button="Add a habit" onClick={() => open('checkin')} />
      ) : (
        <div className="card-grid">
          {checkins.map((c) => {
            const s = habitStats(checks, c.id, today);
            return (
              <article key={c.id} className="card progress-card" style={catVars(c.cat)}>
                <button className="row habit-title" onClick={() => go('habit', { id: c.id })}>
                  <HabitIcon cat={c.cat} />
                  <span className="grow"><strong>{c.title}</strong><small>{c.details || CAT[c.cat]?.name}</small></span>
                  <Icon name="chevron" size={16} className="muted" />
                </button>
                <div className="habit-week">
                  {week.map((d) => (
                    <button key={d} className={`cell${isOn(c.id, d) ? ' on' : ''}${d > today ? ' future' : ''}`} disabled={d > today} aria-pressed={isOn(c.id, d)} aria-label={`${c.title}, ${longDay(d)}`} onClick={() => flip(c.id, d)}>
                      <small>{'SMTWTFS'[parse(d).getDay()]}</small>
                      {isOn(c.id, d) && <Icon name="check" size={11} />}
                    </button>
                  ))}
                </div>
                <small>{s.current} day streak · {s.month} this month</small>
              </article>
            );
          })}
        </div>
      )}
      {checkins.length > 0 && <button className="btn block" onClick={() => open('checkin')}>New habit</button>}
    </Page>
  );
}

/* ----------------------------------------------------------- one habit */

export function HabitDetail() {
  const store = useStore();
  const { checkins, checks, today, remove, restore } = store;
  const { open, notify } = useOverlay();
  const { route, go, back } = useRoute();
  const [date, setDate] = useState(route.date ?? today);
  const [month, setMonth] = useState(startOfMonth(route.date ?? today));
  const habit = checkins.find((c) => c.id === route.id);
  if (!habit) return <Page back="habits" title="Not found"><p className="quiet card">This habit no longer exists.</p></Page>;

  const s = habitStats(checks, habit.id, today);
  const mine = checks.filter((c) => c.checkinId === habit.id);
  const logged = mine.filter((c) => c.done || c.amount || c.note).sort((a, b) => b.date.localeCompare(a.date));
  const pick = (d) => { setDate(d); setMonth(startOfMonth(d)); };

  return (
    <Page tint="mint" back="habits" title="Habit" wide>
      <div className="card progress-card" style={catVars(habit.cat)}>
        <span className="row">
          <HabitIcon cat={habit.cat} />
          <span className="grow"><strong>{habit.title}</strong><small>{habit.details || 'No details yet'}</small></span>
          <Badge cat={habit.cat} />
        </span>
        <button className="btn small" onClick={() => open('checkin', { id: habit.id })}><Icon name="edit" size={14} /> Edit habit</button>
      </div>
      <Summary items={[[s.current, 'Day streak', null, 'peach'], [s.best, 'Best streak', null, 'lilac'], [s.total, 'Days done', null, 'mint']]} />

      <div className="split-view">
        <div className="card">
          <div className="split stepper">
            <button className="icon-btn" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><Icon name="back" size={16} /></button>
            <strong>{parse(month).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</strong>
            <button className="icon-btn" aria-label="Next month" disabled={addMonths(month, 1) > today} onClick={() => setMonth(addMonths(month, 1))}><Icon name="chevron" size={16} /></button>
          </div>
          <div className="month-grid head">{weekdayNames().map((d) => <span key={d}>{d}</span>)}</div>
          <div className="month-grid">
            {monthGrid(month).map((d) => (
              <button key={d} disabled={d > today} aria-pressed={d === date} aria-label={`${longDay(d)}${s.days.has(d) ? ', done' : ''}`}
                className={`${d.slice(0, 7) !== month.slice(0, 7) ? 'out' : ''}${s.days.has(d) ? ' kept' : ''}`} onClick={() => setDate(d)}>
                {parse(d).getDate()}
              </button>
            ))}
          </div>
        </div>
        {/* Keyed so the boxes reload when another day is chosen. */}
        <DayEntry key={`${habit.id}_${date}`} habit={habit} date={date} entry={mine.find((c) => c.date === date)} />
      </div>

      <Section title="Logged days">
        {logged.length ? (
          <div className="card flush list">
            {logged.slice(0, 30).map((c) => (
              <Row key={c.id} cat={habit.cat} icon={c.done ? 'check' : 'edit'} title={shortDay(c.date, today)}
                sub={[c.done ? 'Done' : 'Not done', c.amount, c.note].filter(Boolean).join(' · ')} onClick={() => pick(c.date)} />
            ))}
          </div>
        ) : <p className="quiet card">Nothing logged yet. Choose a day above.</p>}
      </Section>

      <button className="btn danger-line block" onClick={() => open('confirm', {
        title: 'Delete habit?', body: `“${habit.title}” will leave your lists.`,
        onConfirm: () => { back(); remove('checkins', habit.id); notify('Habit deleted', { mood: 'neutral', action: 'Undo', onAction: () => restore('checkins', habit.id) }); },
      })}>Delete habit</button>
      <button className="link center-self" onClick={() => go('habits')}>All habits</button>
    </Page>
  );
}

function DayEntry({ habit, date, entry }) {
  const store = useStore();
  const { notify } = useOverlay();
  const { write } = useChecks(store);
  const [amount, setAmount] = useState(entry?.amount ?? '');
  const [note, setNote] = useState(entry?.note ?? '');
  const done = Boolean(entry?.done);
  const changed = amount !== (entry?.amount ?? '') || note !== (entry?.note ?? '');
  const save = (e) => {
    e.preventDefault();
    write(habit.id, date, { done, amount: amount.trim(), note: note.trim() });
    notify('Day saved', { body: longDay(date) });
  };
  return (
    <form className="card stack" onSubmit={save}>
      <h2>{longDay(date)}</h2>
      <div className="check-row">
        <Check on={done} label={`Done on ${longDay(date)}`} onClick={() => write(habit.id, date, { done: !done })} />
        <span>{done ? 'Done' : 'Not done'}</span>
      </div>
      <Text label="How much" placeholder="1.5 L, 20 minutes…" value={amount} onChange={setAmount} />
      <Area label="Note" rows={2} value={note} onChange={setNote} />
      <button className="btn primary block" type="submit" disabled={!changed}>Save day</button>
      {entry && (
        <button type="button" className="link" onClick={() => {
          store.remove('checks', entry.id);
          setAmount(''); setNote('');
          notify('Day cleared', { mood: 'neutral', action: 'Undo', onAction: () => store.restore('checks', entry.id) });
        }}>Clear this day</button>
      )}
    </form>
  );
}
