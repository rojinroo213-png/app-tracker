import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { ChartCard, H, VizTooltip, useChartChrome } from '../components/charts';
import Icon from '../components/Icon';
import { Card, Empty, StatTile } from '../components/ui';
import { AREA_BY_ID } from '../data/areas';
import { addDays } from '../lib/dates';
import { alignWeekly, byWeekday, pearson, strengthWord, windowChange } from '../lib/stats';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { useAreaColors } from '../lib/theme';
import { entriesFor, fieldOf, formatCompact, formatValue, isNumericField, series } from '../lib/trackers';
import Reports from './Reports';

/**
 * INSIGHTS — the interpretation layer.
 *
 * Everything here is *observed*, and says so. A correlation between two of your
 * trackers is a fact about your log, not a claim about cause; the app states the
 * relationship, the sample size, and then gets out of the way.
 */
export default function Insights() {
  const [tab, setTab] = useState('patterns');
  return (
    <>
      <div className="pill-row">
        <button className="pill" aria-pressed={tab === 'patterns'} onClick={() => setTab('patterns')}>Trends & patterns</button>
        <button className="pill" aria-pressed={tab === 'reports'} onClick={() => setTab('reports')}>Reviews</button>
      </div>
      {tab === 'patterns' ? <Patterns /> : <Reports />}
    </>
  );
}

function Patterns() {
  const store = useStore();
  const { go } = useRoute();
  const colors = useAreaColors();
  const chrome = useChartChrome();

  const year = store.today.slice(0, 4);
  const from = `${year}-01-01`;

  /** Numeric trackers with enough history to say anything about. */
  const analysable = useMemo(
    () => store.liveTrackers
      .filter((t) => isNumericField(fieldOf(t)))
      .map((t) => ({
        tracker: t,
        field: fieldOf(t),
        daily: entriesFor(t.id, store.entries).map((e) => ({ date: e.date, value: Number(e.values?.[t.primary]) }))
          .filter((r) => Number.isFinite(r.value)),
        weekly: series(t, store.entries, { grain: 'week', from, to: store.today }),
      }))
      .filter((x) => x.daily.length >= 8),
    [store.liveTrackers, store.entries, from, store.today],
  );

  /* ---- trends ---- */
  const trends = analysable
    .map((x) => ({ ...x, change: windowChange(x.daily, store.today, 30) }))
    .filter((x) => x.change)
    .sort((a, b) => Math.abs(b.change.pct) - Math.abs(a.change.pct));

  /* ---- correlations ---- */
  const correlations = useMemo(() => {
    const out = [];
    for (let i = 0; i < analysable.length; i += 1) {
      for (let j = i + 1; j < analysable.length; j += 1) {
        const { xs, ys, weeks } = alignWeekly(analysable[i].weekly, analysable[j].weekly);
        const r = pearson(xs, ys);
        if (r != null && Math.abs(r) >= 0.4 && weeks >= 8) {
          out.push({ a: analysable[i], b: analysable[j], r, weeks });
        }
      }
    }
    return out.sort((p, q) => Math.abs(q.r) - Math.abs(p.r)).slice(0, 6);
  }, [analysable]);

  /* ---- weekday patterns ---- */
  const weekdayPatterns = analysable
    .map((x) => ({ ...x, days: byWeekday(x.daily.filter((r) => r.date >= addDays(store.today, -120))) }))
    .filter((x) => x.days.every((d) => d.n >= 2))
    .slice(0, 4);

  if (!analysable.length) {
    return (
      <Empty>
        Not enough logged yet to find anything. Insights need roughly eight entries on a tracker before they will
        say anything at all — which is the point.
      </Empty>
    );
  }

  return (
    <>
      <div className="tiles">
        <StatTile label="Trackers analysed" value={analysable.length} foot="With enough history to read" />
        <StatTile label="Clear movements" value={trends.filter((t) => Math.abs(t.change.pct) >= 10).length} foot="Changed 10% or more" />
        <StatTile label="Relationships found" value={correlations.length} foot="Between pairs of trackers" />
        <StatTile label="Entries behind it" value={store.entries.length.toLocaleString('en-GB')} foot="The whole record" />
      </div>

      {/* ---- trends ---- */}
      <Card title="What has moved" sub="The last 30 days against the 30 before them">
        {trends.length ? (
          <div>
            {trends.slice(0, 10).map(({ tracker, field, change }) => {
              const up = change.delta > 0;
              const flat = Math.abs(change.pct) < 5;
              return (
                <div className="tracker-row" key={tracker.id}>
                  <Icon name={AREA_BY_ID[tracker.areaId]?.icon ?? 'state'} size={16} />
                  <button className="tracker-row__main link-plain" onClick={() => go({ view: 'tracker', trackerId: tracker.id })}>
                    <span className="tracker-row__name">{tracker.name}</span>
                    <span className="tracker-row__meta">
                      {formatValue(field, change.from)} → {formatValue(field, change.to)} · {change.n} entries
                    </span>
                  </button>
                  <span className={`tracker-row__value ${flat ? 'muted' : up ? 'delta--up' : 'delta--down'}`}>
                    {flat ? '→ steady' : `${up ? '↑' : '↓'} ${Math.abs(change.pct)}%`}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty>Nothing has enough recent history to compare yet.</Empty>
        )}
      </Card>

      {/* ---- correlations ---- */}
      <Card title="Things that move together" sub="Measured across the weeks where both were logged">
        {correlations.length ? (
          <>
            <div>
              {correlations.map(({ a, b, r, weeks }) => (
                <div className="tracker-row" key={`${a.tracker.id}-${b.tracker.id}`}>
                  <span className="dot-status" style={{ background: colors[a.tracker.areaId] }} />
                  <div className="tracker-row__main">
                    <p className="tracker-row__name">
                      {a.tracker.name} <span className="muted" style={{ fontWeight: 400 }}>and</span> {b.tracker.name}
                    </p>
                    <p className="tracker-row__meta">
                      {strengthWord(r)} {r > 0 ? 'positive' : 'negative'} relationship · r = {r} · {weeks} weeks compared
                    </p>
                  </div>
                  <span className="tracker-row__value">
                    {r > 0 ? 'rise together' : 'move oppositely'}
                  </span>
                </div>
              ))}
            </div>
            <p className="small muted" style={{ margin: 0 }}>
              These are observed correlations, not proof of causation. Two things moving together can share a cause,
              run in the opposite direction to the one you would guess, or line up by chance — especially over a
              small number of weeks.
            </p>
          </>
        ) : (
          <Empty>
            No relationship strong enough to mention yet. That is a real result, not a missing feature — most pairs
            of things genuinely are unrelated.
          </Empty>
        )}
      </Card>

      {/* ---- weekday patterns ---- */}
      {weekdayPatterns.map(({ tracker, field, days }) => (
        <div className="grid" key={tracker.id}>
          <ChartCard
            className="col-12"
            title={`${tracker.name} by day of the week`}
            sub="Average over the last four months"
            data={days}
            xKey="day"
            xLabel="Day"
            columns={[{ key: 'day', label: 'Day' }, { key: 'value', label: field.label, numeric: true }, { key: 'n', label: 'Entries', numeric: true }]}
          >
            <ResponsiveContainer width="100%" height={H.sm}>
              <BarChart data={days} margin={chrome.margin}>
                <CartesianGrid {...chrome.grid} />
                <XAxis dataKey="day" {...chrome.xAxis} />
                <YAxis {...chrome.yAxis} width={52} tickFormatter={(v) => formatCompact(field, v)} />
                <Tooltip content={<VizTooltip valueFormat={(v) => formatValue(field, v)} />} cursor={chrome.cursor} />
                <Bar dataKey="value" name={field.label} fill={colors[tracker.areaId] ?? chrome.colors.series1} maxBarSize={26} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      ))}
    </>
  );
}
