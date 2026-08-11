import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { ChartCard, H, VizTooltip, useChartChrome } from '../components/charts';
import Icon from '../components/Icon';
import YearHeatmap from '../components/YearHeatmap';
import { Card, Empty, GoalMeter, StatTile } from '../components/ui';
import { AREA_BY_ID } from '../data/areas';
import { FREQUENCIES } from '../data/taxonomy';
import { dailyTotals } from '../lib/stats';
import { evaluateGoal } from '../lib/goals';
import { formatDay } from '../lib/dates';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { useAreaColors } from '../lib/theme';
import { aggregate, entriesFor, fieldOf, formatCompact, formatValue, isNumericField, series, trackerStatus } from '../lib/trackers';
import { AddTrackersDialog } from './Explore';

/**
 * One area, four things: what you track, what you are aiming at, what the history
 * looks like, and what stands out. The same structure repeats for every area —
 * that repetition is what makes sixteen areas learnable.
 */
export default function AreaDetail() {
  const store = useStore();
  const { route, go, back } = useRoute();
  const colors = useAreaColors();
  const chrome = useChartChrome();
  const [adding, setAdding] = useState(false);

  const area = AREA_BY_ID[route.areaId];
  const color = colors[route.areaId] ?? chrome.colors.series1;
  const trackers = store.liveTrackers.filter((t) => t.areaId === route.areaId);
  const trackerIds = new Set(trackers.map((t) => t.id));
  const areaEntries = store.entries.filter((e) => trackerIds.has(e.trackerId));

  const goals = store.goals
    .filter((g) => g.status === 'active' && trackerIds.has(g.trackerId))
    .map((g) => evaluateGoal(g, store.trackerById[g.trackerId], store.entries, store.today));

  const year = store.today.slice(0, 4);
  const heat = useMemo(() => dailyTotals(areaEntries), [areaEntries]);
  const heatMonthly = useMemo(() => {
    const m = new Map();
    areaEntries.forEach((e) => {
      const k = e.date.slice(0, 7);
      if (!m.has(k)) m.set(k, { month: k, entries: 0, days: new Set() });
      m.get(k).entries += 1;
      m.get(k).days.add(e.date);
    });
    return [...m.values()].map((r) => ({ month: r.month, entries: r.entries, days: r.days.size }));
  }, [areaEntries]);

  if (!area) return <Empty>That area no longer exists.</Empty>;

  return (
    <>
      <div className="row">
        <button className="btn btn--sm" onClick={back}>
          <Icon name="chevron" size={14} style={{ transform: 'rotate(180deg)' }} /> Back
        </button>
        <span className="chip" style={{ marginLeft: 'auto' }}>{area.blurb}</span>
      </div>

      <div className="tiles">
        <StatTile label="Trackers" value={trackers.length} foot={`${trackers.filter((t) => t.required).length} on your daily page`} color={color} />
        <StatTile label="Entries" value={areaEntries.length.toLocaleString('en-GB')} foot={`Since ${areaEntries.length ? formatDay(areaEntries[0].date) : '—'}`} />
        <StatTile label="Active goals" value={goals.length} foot={goals.length ? `${goals.filter((g) => g.pace >= 0.92).length} on pace` : 'None set — that is fine'} />
        <StatTile label="Days with data" value={Object.keys(heat).length} foot="In this area" />
      </div>

      {/* ---- Trackers ---- */}
      <Card
        title="Trackers"
        sub="What you observe in this area"
        tools={<button className="btn btn--sm btn--primary" onClick={() => setAdding(true)}><Icon name="plus" size={14} /> Add</button>}
      >
        {trackers.length ? (
          <div>
            {trackers.map((t) => {
              const mine = entriesFor(t.id, store.entries);
              const f = fieldOf(t);
              const latest = aggregate(t, mine.slice(-1), t.primary, 'latest');
              return (
                <div className="tracker-row" key={t.id}>
                  <span className={`dot-status dot-status--${trackerStatus(t, store.entries, store.today)}`} />
                  <button className="tracker-row__main link-plain" onClick={() => go({ view: 'tracker', trackerId: t.id })}>
                    <span className="tracker-row__name">{t.name}</span>
                    <span className="tracker-row__meta">
                      {t.subArea} · {FREQUENCIES[t.frequency].label.toLowerCase()} · {mine.length} entries
                    </span>
                  </button>
                  <span className="tracker-row__value">{latest == null ? '—' : formatValue(f, latest)}</span>
                  <Icon name="arrow" size={14} />
                </div>
              );
            })}
          </div>
        ) : (
          <Empty>No trackers here yet. Add one and this area starts filling in.</Empty>
        )}
      </Card>

      {/* ---- Goals ---- */}
      {goals.length > 0 && (
        <Card title="Goals" sub="Optional, and separate from the trackers above">
          <div>
            {goals.map((ev) => (
              <GoalMeter key={ev.id} ev={ev} color={color} onClick={() => go({ view: 'goals' })} />
            ))}
          </div>
        </Card>
      )}

      {/* ---- History ---- */}
      <div className="grid">
        <ChartCard
          className="col-12"
          title="History"
          sub={`Every day of ${year} in this area — darker means more logged`}
          data={heatMonthly}
          columns={[
            { key: 'month', label: 'Month' },
            { key: 'days', label: 'Days with an entry', numeric: true },
            { key: 'entries', label: 'Entries', numeric: true },
          ]}
        >
          <YearHeatmap totals={heat} year={Number(year)} today={store.today} />
        </ChartCard>
      </div>

      {/* ---- Per-tracker trends ---- */}
      {trackers.filter((t) => t.fields.some(isNumericField)).map((t) => {
        const rows = series(t, store.entries, { grain: 'month', from: `${year}-01-01`, to: store.today })
          .map((r) => ({ ...r, value: r.value ?? 0 }));
        const f = fieldOf(t);
        return (
          <div className="grid" key={t.id}>
            <ChartCard
              className="col-12"
              title={t.name}
              sub={`${AGG_WORD[t.aggregate]} per month · ${f.label}`}
              data={rows}
              xKey="label"
              xLabel="Month"
              columns={[{ key: 'label', label: 'Month' }, { key: 'value', label: f.label, numeric: true }, { key: 'count', label: 'Entries', numeric: true }]}
              tools={<button className="btn btn--ghost btn--sm" onClick={() => go({ view: 'tracker', trackerId: t.id })}><Icon name="arrow" size={14} /></button>}
            >
              <ResponsiveContainer width="100%" height={H.sm}>
                <BarChart data={rows} margin={chrome.margin}>
                  <CartesianGrid {...chrome.grid} />
                  <XAxis dataKey="label" {...chrome.xAxis} />
                  <YAxis {...chrome.yAxis} tickFormatter={(v) => formatCompact(f, v)} width={52} />
                  <Tooltip content={<VizTooltip valueFormat={(v) => formatValue(f, v)} />} cursor={chrome.cursor} />
                  <Bar dataKey="value" name={f.label} fill={color} maxBarSize={24} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        );
      })}

      {adding && <AddTrackersDialog area={area} onClose={() => setAdding(false)} />}
    </>
  );
}

const AGG_WORD = { sum: 'Total', avg: 'Average', latest: 'Latest value', count: 'Times logged' };
