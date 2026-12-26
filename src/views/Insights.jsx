import { useState } from 'react';
import Icon from '../components/Icon';
import { Bars, Breakdown } from '../components/charts';
import { Art, Bar, Chips, Empty, Page, Row, Section, Segmented, Summary, catVars } from '../components/ui';
import { CAT, CATEGORIES, fmtDur, fmtWeight, tracked as trackedCategories } from '../data/categories';
import { MONTHS, addDays, addMonths, dateRange, endOfMonth, parse, startOfMonth, weekStart } from '../lib/dates';
import { useConnections } from '../lib/hooks';
import { SPANS, between, buckets, goalStatus, isDone, measure, patterns, series, shortDay, tasksOn } from '../lib/model';
import { useOverlay } from '../lib/overlay';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';

export default function Insights() {
  const { logs, tasks, sessions, goals, today, profile } = useStore();
  const { open } = useOverlay();
  const { route, go } = useRoute();
  const [period, setPeriod] = useState(route.period ?? 'week');

  const from = period === 'week' ? weekStart(today) : period === 'month' ? startOfMonth(today) : `${today.slice(0, 4)}-01-01`;
  const days = dateRange(from, today);
  const planned = new Map(days.map((d) => { const list = tasksOn(tasks, d); return [d, [list.length, list.filter((t) => isDone(t, d)).length]]; }));
  const sum = (a, b, i) => dateRange(a, b).reduce((n, d) => n + (planned.get(d)?.[i] ?? 0), 0);
  const total = sum(from, today, 0);
  const done = sum(from, today, 1);
  const inRange = between(logs, from, today);
  const spent = inRange.filter((l) => l.cat !== 'sleep').reduce((a, l) => a + (Number(l.data.minutes) || 0), 0);
  const focused = between(sessions, from, today).reduce((a, s) => a + s.minutes, 0);

  const blocks = period === 'week'
    ? Array.from({ length: 7 }, (_, i) => { const d = addDays(from, i); return ['SMTWTFS'[parse(d).getDay()], d, d]; })
    : period === 'month'
      ? Array.from({ length: 5 }, (_, i) => { const a = addDays(from, i * 7); return [`W${i + 1}`, a, i === 4 ? endOfMonth(from) : addDays(a, 6)]; })
      : Array.from({ length: 12 }, (_, i) => { const a = addMonths(from, i); return [MONTHS[i][0], a, endOfMonth(a)]; });
  const pairs = blocks.map(([label, a, b]) => {
    if (a > today) return [label, 0, 0];
    return [label, sum(a, b > today ? today : b, 0), sum(a, b > today ? today : b, 1)];
  });
  const max = Math.max(1, ...pairs.map((p) => p[1]));

  const byArea = Object.values(CAT).filter((c) => c.id !== 'sleep')
    .map((c) => [c.short || c.name, inRange.filter((l) => l.cat === c.id).reduce((a, l) => a + (Number(l.data.minutes) || 0), 0), c.id, () => go('insight', { cat: c.id })])
    .filter((r) => r[1] > 0).sort((a, b) => b[1] - a[1]);
  const found = patterns(logs);
  const fresh = !logs.length && !tasks.length && !goals.length;
  // A category with a goal or entries always has its place here, tracked or not.
  const used = new Set([...goals.map((g) => g.cat), ...logs.map((l) => l.cat)]);
  const areas = CATEGORIES.filter((c) => used.has(c.id) || trackedCategories(profile).includes(c));

  return (
    <Page tint="lilac" title="Insights" sub="See how your life is changing.">
      <Segmented options={[['week', 'Week'], ['month', 'Month'], ['year', 'Year']]} value={period} onChange={setPeriod} />
      {fresh ? (
        <Empty mood="thinking" tint="lilac" title="Insights grow with you" body="Log a few days and your charts and patterns appear here." button="Log something" onClick={() => open('logPicker')} />
      ) : (
        <>
          <div className="stats">
            {[[done, 'Tasks completed'], [total ? `${Math.round((done / total) * 100)}%` : '—', 'Completion rate'], [fmtDur(spent), 'Time tracked'], [fmtDur(focused), 'Focused time']].map(([v, l]) => (
              <div key={l} className="card stat left wash-lilac"><strong>{v}</strong><span>{l}</span></div>
            ))}
          </div>
          <div className="columns two">
            <div>
              <Section title="Planned vs completed">
                <div className="card">
                  <div className="bars pairs">
                    {pairs.map(([label, p, c], i) => (
                      <div key={i} className="bar-col" title={`${label}: ${c} of ${p} done`}>
                        <div className="bar-space">
                          <i className="planned" style={{ height: `${(p / max) * 100}%` }} />
                          <i style={{ height: `${(c / max) * 100}%` }} />
                        </div>
                        <span aria-hidden="true">{label}</span>
                        <em className="sr-only">{c} of {p} done</em>
                      </div>
                    ))}
                  </div>
                  <p className="legend"><span><i className="planned" /> Planned</span><span><i /> Completed</span></p>
                </div>
              </Section>
              <Section title="Time spent by area">
                {byArea.length ? <div className="card"><Breakdown rows={byArea} format={fmtDur} /></div> : <p className="quiet card">No timed entries in this period.</p>}
              </Section>
            </div>
            <div>
              {goals.length > 0 && (
                <Section title="Goal progress" action="All goals" onAction={() => go('goals')}>
                  <div className="card">
                    {goals.map((g) => {
                      const s = goalStatus(g, logs, today);
                      return (
                        <button key={g.id} className="goal-line" onClick={() => go('goal', { id: g.id })}>
                          <span className="split"><strong>{g.title}</strong><small>{CAT[g.cat]?.short || CAT[g.cat]?.name} · {s.pct}%</small></span>
                          <Bar pct={s.pct} cat={g.cat} />
                        </button>
                      );
                    })}
                  </div>
                </Section>
              )}
              <Section title="Patterns across areas">
                {found.length ? found.map((p) => (
                  <button key={p.text} className="card pattern wash-lilac" onClick={() => go('insight', { cat: p.cat })}>
                    <img className="mascot" src="/mascot/mindblown.webp" width="72" height="72" alt="" />
                    <span><strong>{p.text}</strong><small>{p.basis}</small></span>
                  </button>
                )) : <p className="quiet card">Patterns appear once sleep and energy have been logged on at least five long and five short nights.</p>}
              </Section>
            </div>
          </div>
        </>
      )}
      <Section title="All areas">
        <div className="areas">
          {areas.map((c) => {
            const entries = logs.filter((l) => l.cat === c.id).length;
            const aims = goals.filter((g) => g.cat === c.id).length;
            return (
              <button key={c.id} className="card area" style={catVars(c.id)} onClick={() => go('insight', { cat: c.id })}>
                <Art name={c.id} size={72} />
                <strong>{c.short || c.name}</strong>
                <small>{aims ? `${aims} goal${aims > 1 ? 's' : ''} · ` : ''}{entries} entr{entries === 1 ? 'y' : 'ies'}</small>
              </button>
            );
          })}
          <button className="card area new" onClick={() => open('category')}>
            <span className="art icon-art" style={{ width: 72, height: 72 }}><Icon name="plus" size={30} /></span>
            <strong>New category</strong>
          </button>
        </div>
      </Section>
    </Page>
  );
}

/* ------------------------------------------------------ one category */

export function CategoryInsight() {
  const { route, go } = useRoute();
  const cat = CAT[route.cat] ? route.cat : 'sport';
  // Keyed so every filter resets when the category changes.
  return <Detail key={cat} category={CAT[cat]} go={go} />;
}

const UNIT = { hours: 'h', avgHours: 'h' };

function Detail({ category: c, go }) {
  const { logs, goals, today, profile } = useStore();
  const { open } = useOverlay();
  const [metric, setMetric] = useState(0);
  const [span, setSpan] = useState('7d');
  const [month, setMonth] = useState(today.slice(0, 7));
  const [group, setGroup] = useState('');

  const all = logs.filter((l) => l.cat === c.id);
  const groups = [...new Set(all.map((l) => l.data[c.group]).filter(Boolean))];
  const mine = group ? all.filter((l) => l.data[c.group] === group) : all;
  const anchor = month === today.slice(0, 7) ? today : endOfMonth(`${month}-01`);
  const [label, key, mode] = c.metrics[metric];
  const data = series(mine, anchor, span, key, mode);
  const windows = buckets(anchor, span);
  const current = between(mine, windows[0].from, windows[windows.length - 1].to).sort((a, b) => a.date.localeCompare(b.date));
  const length = dateRange(windows[0].from, anchor).length;
  const previous = between(mine, addDays(windows[0].from, -length), addDays(windows[0].from, -1));
  const value = measure(current, key, mode);
  const before = measure(previous, key, mode);
  const delta = previous.length && before ? Math.round(((value - before) / Math.abs(before)) * 100) : null;
  const show = (v, k = key, m = mode) => (v == null ? '—' : k === 'weight' ? fmtWeight(v, profile) : ['spend', 'income', 'saved'].includes(k) ? `${profile.currency}${v.toLocaleString()}` : `${v.toLocaleString()}${UNIT[m] ? ' h' : ''}`);

  const years = [...new Set([today.slice(0, 4), ...all.map((l) => l.date.slice(0, 4))])].sort().reverse();
  const year = month.slice(0, 4);
  const setYear = (y) => setMonth(y === today.slice(0, 4) ? today.slice(0, 7) : `${y}-12`);

  const week = between(all, addDays(today, -6), today);
  const headline = measure([...week].sort((a, b) => a.date.localeCompare(b.date)), c.metrics[0][1], c.metrics[0][2]);
  const linked = goals.filter((g) => g.cat === c.id);
  const goalCards = linked.map((g) => {
    const s = goalStatus(g, logs, today);
    return (
      <button key={g.id} className="card goal-line" onClick={() => go('goal', { id: g.id })}>
        <span className="split"><strong>{g.title}</strong><small>{s.value.toLocaleString()} of {s.target.toLocaleString()} {g.unit === '€' ? profile.currency : g.unit}</small></span>
        <Bar pct={s.pct} cat={c.id} />
        <small>{s.note}</small>
      </button>
    );
  });
  const chips = CATEGORIES.filter((x) => trackedCategories(profile).includes(x) || x.id === c.id || goals.some((g) => g.cat === x.id));
  if (!chips.includes(c)) chips.push(c);
  const counts = current.reduce((m, l) => { const g = l.data[c.group]; if (g) m[g] = (m[g] || 0) + (c.id === 'finance' ? (l.data.type === 'Expense' ? Number(l.data.amount) || 0 : 0) : 1); return m; }, {});
  const rows = Object.entries(counts).filter((r) => r[1]).sort((a, b) => b[1] - a[1]);

  let tiles = [[current.length, 'Entries'], ...c.metrics.filter((_, i) => i !== metric).map(([l, k, m]) => [show(measure(current, k, m), k, m), l])];
  if (c.id === 'finance') {
    const of = (type) => current.filter((l) => l.data.type === type).reduce((a, l) => a + (Number(l.data.amount) || 0), 0);
    const money = (v) => `${profile.currency}${Math.round(v).toLocaleString()}`;
    const income = of('Income');
    const biggest = Math.max(0, ...current.filter((l) => l.data.type === 'Expense').map((l) => Number(l.data.amount) || 0));
    tiles = [[money(income), 'Income'], [money(of('Expense')), 'Expenses'], [money(of('Savings')), 'Savings'],
      [income ? `${Math.round((of('Savings') / income) * 100)}%` : '—', 'Savings rate'], [money(of('Expense') / length), 'Avg daily spend'], [money(biggest), 'Largest expense']];
  }

  return (
    <Page tint={c.tint} back="insights" title={c.name} wide>
      <Chips coloured value={c.id} onChange={(id) => go('insight', { cat: id }, { replace: true })}
        options={chips.map((x) => [x.id, x.short || x.name])} />
      <div className="card banner" style={catVars(c.id)}>
        <div>
          <p className="eyebrow">Last 7 days</p>
          <p className="huge">{week.length ? show(headline, c.metrics[0][1], c.metrics[0][2]) : '—'}</p>
          <p>{c.metrics[0][0].toLowerCase()} · {week.length} entr{week.length === 1 ? 'y' : 'ies'}</p>
        </div>
        <Art name={c.id} size={112} />
      </div>

      {c.id === 'books' && <Reading />}
      {c.id === 'podcast' && <Listening />}

      <Section title="Goals" action="Set a goal" onAction={() => open('goal', { cat: c.id })}>
        {linked.length ? goalCards : (
          <div className="card flush"><Row cat={c.id} icon="target" title={`Set a ${c.name.toLowerCase()} goal`} sub="Buddy tracks the pace for you" onClick={() => open('goal', { cat: c.id })} /></div>
        )}
      </Section>

      {!all.length ? (
        <Empty art={c.id} tint={c.tint} title="No data to chart yet" body="Your first entry starts the chart." button={c.log} onClick={() => open('log', { cat: c.id })} />
      ) : (
        <>
          <div className="filters">
            <select aria-label="Year" value={year} onChange={(e) => setYear(e.target.value)}>{years.map((y) => <option key={y}>{y}</option>)}</select>
            <select aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)}>
              {MONTHS.map((m, i) => `${year}-${String(i + 1).padStart(2, '0')}`).filter((m) => m <= today.slice(0, 7)).map((m) => <option key={m} value={m}>{MONTHS[Number(m.slice(5)) - 1]}</option>)}
            </select>
            {groups.length > 0 && (
              <select aria-label="Filter" value={group} onChange={(e) => setGroup(e.target.value)}>
                <option value="">All {c.name.toLowerCase()}</option>
                {groups.map((g) => <option key={g}>{g}</option>)}
              </select>
            )}
          </div>
          <div className="columns two">
            <div>
              <div className="card stack">
                <div className="chips">{c.metrics.map(([l], i) => <button key={l} aria-pressed={metric === i} onClick={() => setMetric(i)}>{l}</button>)}</div>
                <div className="split end">
                  <div><p className="huge">{current.length ? show(value) : '—'}</p><small>{mode.startsWith('avg') ? 'Average' : mode === 'latest' ? 'Latest' : 'Total'} · {SPANS.find((s) => s[0] === span)[1]} to {shortDay(anchor, today).toLowerCase()}</small></div>
                  {delta != null && <small>{delta > 0 ? '+' : ''}{delta}% vs previous</small>}
                </div>
                <Bars data={data} cat={c.id} unit={label} />
                <Segmented options={SPANS} value={span} onChange={setSpan} />
              </div>
            </div>
            <div>
              <div className="stats three">{tiles.map(([v, l]) => <div key={l} className="card stat left" style={catVars(c.id)}><strong>{v}</strong><span>{l}</span></div>)}</div>
              {rows.length > 0 && (
                <div className="card stack-s">
                  <strong>{c.id === 'finance' ? 'Spending by category' : `By ${c.fields.find((f) => f.key === c.group)?.label.toLowerCase()}`}</strong>
                  <Breakdown rows={rows} cat={c.id} format={(v) => (c.id === 'finance' ? `${profile.currency}${v.toLocaleString()}` : `${v}×`)} />
                </div>
              )}
            </div>
          </div>
        </>
      )}
      <button className="btn primary block" onClick={() => open('log', { cat: c.id })}>{c.log}</button>
      <button className="btn block" onClick={() => go('history', { cat: c.id })}>See log history</button>
    </Page>
  );
}

function Reading() {
  const { profile } = useStore();
  const { open } = useOverlay();
  const { go } = useRoute();
  const book = profile.currentlyReading;
  return (
    <div className="card flush">
      {book
        ? <Row cat="books" title={book.title} sub={`Currently reading · ${book.author} · tap to log pages`} onClick={() => open('log', { cat: 'books', preset: { book: book.title, author: book.author } })} />
        : <Row cat="books" icon="upload" title="Import from Goodreads" sub="Bring in your read and current books" onClick={() => go('settings', { section: 'connections' })} />}
    </div>
  );
}

function Listening() {
  const { open } = useOverlay();
  const { go } = useRoute();
  const spotify = useConnections().spotify;
  if (!spotify?.token) return <div className="card flush"><Row cat="podcast" icon="link" title="Connect Spotify" sub="Log your saved episodes in two taps" onClick={() => go('settings', { section: 'connections' })} /></div>;
  const episodes = (spotify.episodes ?? []).slice(0, 6);
  return (
    <Section title="From Spotify">
      <div className="card flush list">
        {episodes.map((e) => <Row key={e.id} cat="podcast" title={e.name} sub={`${e.show} · ${e.minutes} min`} trailing={<Icon name="plus" />}
          onClick={() => open('log', { cat: 'podcast', preset: { show: e.name, host: e.show, minutes: e.minutes, episodes: 1, completion: e.finished ? 100 : '' } })} />)}
        {!episodes.length && <p className="quiet">No saved episodes found. Save an episode in Spotify, then refresh in Connections.</p>}
      </div>
    </Section>
  );
}
