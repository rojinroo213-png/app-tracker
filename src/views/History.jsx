import { useState } from 'react';
import Icon from '../components/Icon';
import { Chips, Empty, Page, Summary, catVars } from '../components/ui';
import { CAT, fmtDur, sleepMinutes, tracked } from '../data/categories';
import { addDays, parse, weekStart } from '../lib/dates';
import { clock, longDay, streak } from '../lib/model';
import { useOverlay } from '../lib/overlay';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';

const NOTHING = {
  social: 'No social moments yet', podcast: 'Nothing listened yet', books: 'No reading yet', sleep: 'No nights logged',
  health: 'No health records yet', finance: 'No money tracked yet', food: 'No meals yet', sport: 'No training yet',
  work: 'No work logged', learning: 'No learning yet', home: 'Nothing at home yet',
};
const HINT = {
  social: 'Note who you saw and how it felt.', podcast: 'Add an episode, or connect Spotify.', books: 'Log a few pages, or import Goodreads.',
  sleep: 'Bedtime and wake-up are enough.', health: 'Weight, energy or a symptom.', finance: 'Add one expense to begin.',
  food: 'What you ate, and if you like, how good it was.', sport: 'A walk counts. Log it and your streak begins.',
  work: 'Track a focus block or a meeting.', learning: 'A lesson, a chapter, a practice session.', home: 'Cooking, cleaning, the dog.',
};

export default function History() {
  const store = useStore();
  const { today, logs, notes, profile } = store;
  const { open, notify } = useOverlay();
  const { route, go } = useRoute();
  const [date, setDate] = useState(route.date ?? today);
  const [cat, setCat] = useState(route.cat ?? 'all');

  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(date), i));
  const dayLogs = logs.filter((l) => l.date === date);
  const shown = dayLogs.filter((l) => cat === 'all' || l.cat === cat).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const dayNotes = cat === 'all' ? notes.filter((n) => n.date === date) : [];
  const sleep = dayLogs.filter((l) => l.cat === 'sleep').reduce((a, l) => a + sleepMinutes(l.data), 0);
  const everInCat = logs.filter((l) => cat === 'all' || l.cat === cat);
  const lastInCat = [...everInCat].sort((a, b) => b.date.localeCompare(a.date))[0];

  const remove = (kind, item, label) => open('confirm', {
    title: `Delete ${label}?`, body: 'It disappears from your history and charts.',
    onConfirm: () => { store.remove(kind, item.id); notify('Deleted', { mood: 'neutral', action: 'Undo', onAction: () => store.restore(kind, item.id) }); },
  });
  const copy = (l) => {
    store.save('logs', { ...l, id: undefined, date: today, createdAt: undefined, source: undefined });
    notify('Copied to today', { body: l.title });
  };

  const picker = (
    <label className="round date-jump" aria-label="Pick a date">
      <Icon name="calendar" />
      <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} onClick={(e) => e.target.showPicker?.()} />
    </label>
  );

  return (
    <Page tint="mint" title="Log history" sub="Review and manage your daily entries." action={picker}>
      <div className="week">
        <button className="icon-btn" aria-label="Previous week" onClick={() => setDate(addDays(date, -7))}><Icon name="back" size={16} /></button>
        {week.map((d) => (
          <button key={d} aria-pressed={d === date} disabled={d > today} onClick={() => setDate(d)} className={logs.some((l) => l.date === d) ? 'has' : ''}>
            <small>{parse(d).toLocaleDateString('en-GB', { weekday: 'short' })}</small>
            <strong>{parse(d).getDate()}</strong>
          </button>
        ))}
        <button className="icon-btn" aria-label="Next week" disabled={week[6] >= today} onClick={() => setDate(addDays(date, 7) > today ? today : addDays(date, 7))}><Icon name="chevron" size={16} /></button>
      </div>

      <Chips coloured value={cat} onChange={setCat}
        options={[['all', 'All'], ...[...tracked(profile), ...(cat === 'all' || tracked(profile).some((c) => c.id === cat) ? [] : [CAT[cat]])].map((c) => [c.id, c.short || c.name])]} />

      <Summary items={[
        [dayLogs.length, date === today ? 'Entries today' : 'Entries', 'check', 'mint'],
        [sleep ? fmtDur(sleep) : '—', 'Slept', 'moon', 'lilac'],
        [streak(logs, today), 'Day streak', 'chart', 'peach'],
      ]} />

      <p className="date-title">{longDay(date)}</p>

      {!everInCat.length ? (
        cat === 'all'
          ? <Empty mood="thinking" tint="mint" title="Nothing logged yet" body="Log how you slept, what you ate or a short walk. It takes ten seconds." button="Log your first entry" onClick={() => open('logPicker', { date })} />
          : <Empty art={cat} tint={CAT[cat].tint} title={NOTHING[cat] ?? `No ${CAT[cat].name} entries yet`} body={HINT[cat] ?? 'Your first one starts the history.'} button={CAT[cat].log} onClick={() => open('log', { cat, date })} />
      ) : (
        <>
          <div className="entries">
            {shown.map((l) => {
              const c = CAT[l.cat];
              return (
                <article key={l.id} className="card entry" style={catVars(l.cat)}>
                  <div className="entry-top">
                    <span className="cat-icon"><Icon name={c.icon} size={17} /></span>
                    <div className="grow">
                      <p><strong>{l.title}</strong> <em className="tag">{l.cat === 'health' ? 'record' : l.source ? l.source : 'activity'}</em></p>
                      {(l.summary || c.detail(l.data)) && <p className="muted">{l.summary || c.detail(l.data)}</p>}
                      {l.note && <p className="muted">{l.note}</p>}
                      {l.time && <p className="when"><Icon name="clock" size={12} /> {clock(l.time, profile.timeFormat)}</p>}
                    </div>
                  </div>
                  <div className="split entry-foot">
                    <strong>{c.value(l.data, profile)}</strong>
                    <span className="row">
                      <button className="icon-btn" aria-label="Edit" onClick={() => open('log', { cat: l.cat, id: l.id })}><Icon name="edit" size={15} /></button>
                      <button className="icon-btn" aria-label="Copy to today" onClick={() => copy(l)}><Icon name="copy" size={15} /></button>
                      <button className="icon-btn" aria-label="Delete" onClick={() => remove('logs', l, 'entry')}><Icon name="trash" size={15} /></button>
                    </span>
                  </div>
                </article>
              );
            })}
            {dayNotes.map((n) => (
              <article key={n.id} className="card entry note wash-mint">
                <p><em className="tag">Note</em> <span className="muted">{clock(n.time, profile.timeFormat)}</span> {n.mood && <em className="tag">{n.mood}</em>}</p>
                <p>“{n.text}”</p>
                <div className="split entry-foot">
                  <span className="muted">{n.tags}</span>
                  <span className="row">
                    <button className="icon-btn" aria-label="Edit note" onClick={() => open('note', { id: n.id })}><Icon name="edit" size={15} /></button>
                    <button className="icon-btn" aria-label="Delete note" onClick={() => remove('notes', n, 'note')}><Icon name="trash" size={15} /></button>
                  </span>
                </div>
              </article>
            ))}
          </div>
          {!shown.length && !dayNotes.length && (
            <div className="card center stack">
              <p className="muted">Nothing {cat === 'all' ? 'logged' : `in ${CAT[cat].name}`} on this day.</p>
              {lastInCat && <button className="link" onClick={() => setDate(lastInCat.date)}>Go to the last entry</button>}
            </div>
          )}
          <button className="btn primary block" onClick={() => (cat === 'all' ? open('logPicker', { date }) : open('log', { cat, date }))}>
            {cat === 'all' ? 'Add an entry' : CAT[cat].log}
          </button>
          {cat !== 'all' && <button className="btn block" onClick={() => go('insight', { cat })}>See {CAT[cat].name} insights</button>}
        </>
      )}
      {cat !== 'all' && <button className="link center-self" onClick={() => open('goal', { cat })}>Set a {CAT[cat].name.toLowerCase()} goal</button>}
    </Page>
  );
}
