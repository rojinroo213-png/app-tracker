import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { ChartCard, H, VizTooltip, useChartChrome } from '../components/charts';
import Icon from '../components/Icon';
import { Card, Empty, StatTile } from '../components/ui';
import { AREA_BY_ID, AREAS } from '../data/areas';
import { CLASSIFICATION, classifyGoal, evaluateGoal } from '../lib/goals';
import { MONTHS, addDays, formatDay, weekStart } from '../lib/dates';
import { pct } from '../lib/format';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { useAreaColors } from '../lib/theme';
import { aggregate, entriesFor, fieldOf, formatValue, summarise } from '../lib/trackers';

/**
 * REPORTS — the reflection layer, on four scales.
 *
 * Each scale asks a different question, so each report is a different shape:
 *   week    — how consistent was I?
 *   month   — what changed?
 *   quarter — am I moving toward my goals?
 *   year    — what did this year look like?
 */
const SCALES = [
  { id: 'week', label: 'Weekly', question: 'How consistent was I?' },
  { id: 'month', label: 'Monthly', question: 'What changed?' },
  { id: 'quarter', label: 'Quarterly', question: 'Am I moving toward my goals?' },
  { id: 'year', label: 'Yearly', question: 'What did this year look like?' },
];

export default function Reports() {
  const store = useStore();
  const [scale, setScale] = useState('week');
  const [offset, setOffset] = useState(0);

  const window = useMemo(() => windowFor(scale, store.today, offset), [scale, store.today, offset]);

  return (
    <>
      <div className="row">
        <div className="pill-row">
          {SCALES.map((s) => (
            <button key={s.id} className="pill" aria-pressed={scale === s.id} onClick={() => { setScale(s.id); setOffset(0); }}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="row" style={{ marginLeft: 'auto', gap: 6 }}>
          <button className="btn btn--sm" onClick={() => setOffset((o) => o - 1)} aria-label="Earlier period">
            <Icon name="chevron" size={14} style={{ transform: 'rotate(180deg)' }} />
          </button>
          <span className="chip">{window.label}</span>
          <button className="btn btn--sm" onClick={() => setOffset((o) => Math.min(0, o + 1))} disabled={offset === 0} aria-label="Later period">
            <Icon name="chevron" size={14} />
          </button>
        </div>
      </div>

      <p className="small muted" style={{ margin: 0 }}>{SCALES.find((s) => s.id === scale).question}</p>

      {scale === 'year' ? <YearReport window={window} /> : <PeriodReport window={window} scale={scale} />}
    </>
  );
}

/* ----------------------------------------------------------------- window */

function windowFor(scale, today, offset) {
  if (scale === 'week') {
    const start = addDays(weekStart(today), offset * 7);
    const end = addDays(start, 6);
    return { start, end: end > today ? today : end, label: `Week of ${formatDay(start)}`, prevStart: addDays(start, -7), prevEnd: addDays(start, -1) };
  }
  if (scale === 'month') {
    const d = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + offset, 1);
    const start = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    const endDate = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    const end = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`;
    const p = new Date(d.getFullYear(), d.getMonth() - 1, 1);
    const pEnd = new Date(d.getFullYear(), d.getMonth(), 0);
    return {
      start, end: end > today ? today : end,
      label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
      prevStart: `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, '0')}-01`,
      prevEnd: `${p.getFullYear()}-${String(p.getMonth() + 1).padStart(2, '0')}-${String(pEnd.getDate()).padStart(2, '0')}`,
    };
  }
  if (scale === 'quarter') {
    const q = Math.floor((Number(today.slice(5, 7)) - 1) / 3) + offset;
    const year = Number(today.slice(0, 4)) + Math.floor(q / 4);
    const qi = ((q % 4) + 4) % 4;
    const startMonth = qi * 3 + 1;
    const start = `${year}-${String(startMonth).padStart(2, '0')}-01`;
    const endDate = new Date(year, startMonth + 2, 0);
    const end = `${year}-${String(startMonth + 2).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`;
    return { start, end: end > today ? today : end, label: `Q${qi + 1} ${year}`, prevStart: null, prevEnd: null };
  }
  const year = Number(today.slice(0, 4)) + offset;
  return { start: `${year}-01-01`, end: `${year}-12-31` > today ? today : `${year}-12-31`, label: String(year), prevStart: `${year - 1}-01-01`, prevEnd: `${year - 1}-12-31` };
}

/* --------------------------------------------------- week / month / quarter */

function PeriodReport({ window, scale }) {
  const store = useStore();
  const { go } = useRoute();
  const colors = useAreaColors();
  const chrome = useChartChrome();

  const inRange = (e, a, b) => e.date >= a && e.date <= b;
  const entries = store.entries.filter((e) => inRange(e, window.start, window.end));
  const prior = window.prevStart ? store.entries.filter((e) => inRange(e, window.prevStart, window.prevEnd)) : [];

  const days = new Set(entries.map((e) => e.date)).size;
  const spanDays = Math.round((new Date(window.end) - new Date(window.start)) / 86400000) + 1;

  const perArea = AREAS.filter((a) => store.areas[a.id]).map((a) => {
    const ids = new Set(store.liveTrackers.filter((t) => t.areaId === a.id).map((t) => t.id));
    return { area: a, name: a.name, entries: entries.filter((e) => ids.has(e.trackerId)).length };
  }).filter((r) => r.entries > 0).sort((x, y) => y.entries - x.entries);

  /** Per-tracker movement against the previous period of the same length. */
  const movements = store.liveTrackers.map((t) => {
    const f = fieldOf(t);
    const now = aggregate(t, entries.filter((e) => e.trackerId === t.id), t.primary, t.aggregate);
    const before = prior.length ? aggregate(t, prior.filter((e) => e.trackerId === t.id), t.primary, t.aggregate) : null;
    return { tracker: t, field: f, now, before };
  }).filter((m) => m.now != null && typeof m.now === 'number');

  const goals = store.goals.filter((g) => g.status === 'active')
    .map((g) => evaluateGoal(g, store.trackerById[g.trackerId], store.entries, window.end))
    .filter((g) => !g.missing);

  return (
    <>
      <div className="tiles">
        <StatTile label="Entries" value={entries.length} foot={`Across ${perArea.length} areas`} />
        <StatTile label="Days with data" value={days} unit={`/ ${spanDays}`} foot={pct(days / Math.max(1, spanDays))} />
        <StatTile label="Trackers used" value={new Set(entries.map((e) => e.trackerId)).size} foot={`Of ${store.liveTrackers.length}`} />
        {window.prevStart && <StatTile label="Versus before" value={`${entries.length - prior.length >= 0 ? '+' : ''}${entries.length - prior.length}`} foot="Entries, against the previous period" />}
      </div>

      {entries.length === 0 ? (
        <Empty>Nothing logged in this period. Not every week gets recorded, and that is fine.</Empty>
      ) : (
        <>
          <div className="grid">
            <ChartCard
              className="col-12"
              title="Where the attention went"
              sub="Entries logged per area in this period"
              data={perArea}
              columns={[{ key: 'name', label: 'Area' }, { key: 'entries', label: 'Entries', numeric: true }]}
            >
              <ResponsiveContainer width="100%" height={Math.max(H.sm, perArea.length * 32 + 30)}>
                <BarChart data={perArea} layout="vertical" margin={{ ...chrome.margin, right: 40 }}>
                  <CartesianGrid {...chrome.grid} vertical horizontal={false} />
                  <XAxis type="number" allowDecimals={false} {...chrome.xAxis} />
                  <YAxis type="category" dataKey="name" width={128} {...chrome.yAxis} />
                  <Tooltip content={<VizTooltip />} cursor={chrome.cursor} />
                  <Bar dataKey="entries" name="Entries" maxBarSize={20} radius={[0, 4, 4, 0]}
                    fill={chrome.colors.series1}
                    label={{ position: 'right', fill: chrome.colors.textSecondary, fontSize: 11 }} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <Card title={scale === 'week' ? 'The week in numbers' : 'What changed'} sub={window.prevStart ? 'Against the period before' : 'Totals for this period'}>
            <div>
              {movements.map(({ tracker, field, now, before }) => {
                const delta = before == null || before === 0 ? null : Math.round(((now - before) / Math.abs(before)) * 100);
                return (
                  <div className="tracker-row" key={tracker.id}>
                    <span className="dot-status" style={{ background: colors[tracker.areaId] }} />
                    <button className="tracker-row__main link-plain" onClick={() => go({ view: 'tracker', trackerId: tracker.id })}>
                      <span className="tracker-row__name">{tracker.name}</span>
                      <span className="tracker-row__meta">{AREA_BY_ID[tracker.areaId]?.name}</span>
                    </button>
                    <span className="tracker-row__value">{formatValue(field, now)}</span>
                    <span className={`tracker-row__value ${delta == null ? 'muted' : delta > 0 ? 'delta--up' : delta < 0 ? 'delta--down' : 'muted'}`} style={{ width: 68, textAlign: 'right' }}>
                      {delta == null ? '—' : `${delta > 0 ? '+' : ''}${delta}%`}
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>

          {scale === 'quarter' && goals.length > 0 && (
            <Card title="Goals at the end of the quarter" sub="Where each intention stood">
              <div>
                {goals.map((ev) => {
                  const cls = CLASSIFICATION[classifyGoal(ev)];
                  return (
                    <div className="tracker-row" key={ev.id}>
                      <span className={`status status--${cls.token}`} style={{ width: 130 }}>{cls.label}</span>
                      <div className="tracker-row__main">
                        <p className="tracker-row__name">{ev.title}</p>
                        <p className="tracker-row__meta">{cls.blurb}</p>
                      </div>
                      <span className="tracker-row__value">{Math.round(ev.pct * 100)}%</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------ year report */

function YearReport({ window }) {
  const store = useStore();
  const { go } = useRoute();
  const colors = useAreaColors();
  const chrome = useChartChrome();
  const year = window.label;

  const entries = store.entries.filter((e) => e.date >= window.start && e.date <= window.end);
  const days = new Set(entries.map((e) => e.date)).size;

  const goals = store.goals
    .map((g) => evaluateGoal(g, store.trackerById[g.trackerId], store.entries, window.end))
    .filter((g) => !g.missing)
    .map((g) => ({ ...g, klass: classifyGoal(g) }));

  const grouped = Object.keys(CLASSIFICATION).map((k) => ({ key: k, ...CLASSIFICATION[k], items: goals.filter((g) => g.klass === k) }));

  const monthly = useMemo(() => {
    const m = Array.from({ length: 12 }, (_, i) => ({ month: MONTHS[i], entries: 0 }));
    entries.forEach((e) => { m[Number(e.date.slice(5, 7)) - 1].entries += 1; });
    return m.filter((row, i) => i <= Number(window.end.slice(5, 7)) - 1);
  }, [entries, window.end]);

  const areasUsed = AREAS.filter((a) => store.areas[a.id]);

  /** Events are what a year is actually remembered by. */
  const milestones = store.liveTrackers
    .filter((t) => t.kind === 'event')
    .flatMap((t) => entriesFor(t.id, store.entries)
      .filter((e) => e.date >= window.start && e.date <= window.end)
      .map((e) => ({ tracker: t, entry: e })))
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date))
    .slice(0, 12);

  return (
    <>
      <Card>
        <p className="onboard__step">01 — The year at a glance</p>
        <p className="hero">{year}</p>
        <p className="small muted">
          {entries.length.toLocaleString('en-GB')} entries across {days} days and {areasUsed.length} life areas,
          from {store.liveTrackers.length} trackers.
        </p>
      </Card>

      <div className="tiles">
        <StatTile label="Entries" value={entries.length.toLocaleString('en-GB')} />
        <StatTile label="Days recorded" value={days} foot={pct(days / 365)} />
        <StatTile label="Goals set" value={goals.length} foot={`${goals.filter((g) => g.klass === 'achieved').length} achieved`} />
        <StatTile label="Areas tracked" value={areasUsed.length} foot={`Of ${AREAS.length} available`} />
      </div>

      <div className="grid">
        <ChartCard
          className="col-12"
          title="02 — The shape of the year"
          sub="Entries logged each month"
          data={monthly}
          xKey="month"
          xLabel="Month"
          columns={[{ key: 'month', label: 'Month' }, { key: 'entries', label: 'Entries', numeric: true }]}
        >
          <ResponsiveContainer width="100%" height={H.md}>
            <BarChart data={monthly} margin={chrome.margin}>
              <CartesianGrid {...chrome.grid} />
              <XAxis dataKey="month" {...chrome.xAxis} />
              <YAxis {...chrome.yAxis} />
              <Tooltip content={<VizTooltip />} cursor={chrome.cursor} />
              <Bar dataKey="entries" name="Entries" fill={chrome.colors.series1} maxBarSize={26} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* ---- goals, classified four ways ---- */}
      <Card title="03 — Your goals" sub="Four outcomes, and thin tracking is not one of the failures">
        {goals.length ? (
          <div className="stack">
            {grouped.filter((g) => g.items.length).map((g) => (
              <div key={g.key}>
                <p className="group-label">
                  <span className={`status status--${g.token}`}>{g.label}</span> · {g.blurb}
                </p>
                <div>
                  {g.items.map((ev) => (
                    <div className="tracker-row" key={ev.id}>
                      <span className="dot-status" style={{ background: colors[ev.tracker.areaId] }} />
                      <button className="tracker-row__main link-plain" onClick={() => go({ view: 'tracker', trackerId: ev.tracker.id })}>
                        <span className="tracker-row__name">{ev.title}</span>
                        <span className="tracker-row__meta">
                          {ev.entryCount} entries · {AREA_BY_ID[ev.tracker.areaId]?.name}
                        </span>
                      </button>
                      <span className="tracker-row__value">{Math.round(ev.pct * 100)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <p className="small muted" style={{ margin: 0 }}>
              "Not enough data" means the log is too thin to judge — not that the goal was missed. Twelve logged
              exercise sessions and twelve actual exercise sessions are different claims, and only the first one
              is evidenced here.
            </p>
          </div>
        ) : (
          <Empty>No goals this year. A year of observation is a legitimate year.</Empty>
        )}
      </Card>

      {/* ---- per area ---- */}
      {areasUsed.map((a, i) => {
        const ids = new Set(store.liveTrackers.filter((t) => t.areaId === a.id).map((t) => t.id));
        const areaEntries = entries.filter((e) => ids.has(e.trackerId));
        if (!areaEntries.length) return null;
        return (
          <Card key={a.id} title={`${String(i + 4).padStart(2, '0')} — ${a.name}`} sub={`${areaEntries.length} entries this year`}>
            <div>
              {store.liveTrackers.filter((t) => t.areaId === a.id).map((t) => {
                const mine = areaEntries.filter((e) => e.trackerId === t.id);
                if (!mine.length) return null;
                const f = fieldOf(t);
                const total = aggregate(t, mine, t.primary, t.aggregate);
                return (
                  <div className="tracker-row" key={t.id}>
                    <button className="tracker-row__main link-plain" onClick={() => go({ view: 'tracker', trackerId: t.id })}>
                      <span className="tracker-row__name">{t.name}</span>
                      <span className="tracker-row__meta">{mine.length} entries</span>
                    </button>
                    <span className="tracker-row__value">{total == null ? '—' : formatValue(f, total)}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}

      {/* ---- milestones ---- */}
      <Card title="Milestones" sub="The events the year is actually remembered by">
        {milestones.length ? (
          <ul className="timeline">
            {milestones.map(({ tracker, entry }) => (
              <li className="timeline__item" key={entry.id}>
                <span className="timeline__rail">
                  <span className="timeline__node" style={{ background: colors[tracker.areaId] }} />
                  <span className="timeline__line" />
                </span>
                <span className="timeline__body">
                  <span className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontSize: 13.5, fontWeight: 560 }}>{tracker.name}</span>
                    <span className="small muted">{formatDay(entry.date, true)}</span>
                  </span>
                  <span className="small muted" style={{ display: 'block' }}>{summarise(tracker, entry)}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No one-off events logged this year.</Empty>
        )}
      </Card>

      {/* ---- next year ---- */}
      <Card title="Next year's starting point" sub="Where this year leaves you">
        <div>
          {store.liveTrackers.filter((t) => t.aggregate === 'latest').map((t) => {
            const mine = entriesFor(t.id, store.entries).filter((e) => e.date <= window.end);
            if (!mine.length) return null;
            const f = fieldOf(t);
            return (
              <div className="tracker-row" key={t.id}>
                <span className="dot-status" style={{ background: colors[t.areaId] }} />
                <div className="tracker-row__main">
                  <p className="tracker-row__name">{t.name}</p>
                  <p className="tracker-row__meta">Last recorded {formatDay(mine[mine.length - 1].date)}</p>
                </div>
                <span className="tracker-row__value">{formatValue(f, aggregate(t, mine, t.primary, 'latest'))}</span>
              </div>
            );
          })}
        </div>
      </Card>
    </>
  );
}
