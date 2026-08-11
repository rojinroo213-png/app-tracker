import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { ChartCard, VizTooltip, useChartChrome } from '../components/charts';
import Icon from '../components/Icon';
import { Card, Empty, GoalMeter, Modal, Select, StatTile } from '../components/ui';
import { AREA_BY_ID } from '../data/areas';
import { evaluateGoal } from '../lib/goals';
import { yearProgress } from '../lib/dates';
import { pct } from '../lib/format';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { useAreaColors } from '../lib/theme';
import { GoalDialog } from './TrackerDetail';

/**
 * GOALS — its own layer, listing every intention across every area.
 *
 * A goal has a life of its own: active, paused, completed, archived. Pausing exists
 * because life happens and a paused goal is not a failed one.
 */
export default function GoalsView() {
  const store = useStore();
  const { go } = useRoute();
  const colors = useAreaColors();
  const chrome = useChartChrome();
  const [tab, setTab] = useState('active');
  const [adding, setAdding] = useState(false);

  const evaluated = useMemo(
    () => store.goals
      .map((g) => ({ ...evaluateGoal(g, store.trackerById[g.trackerId], store.entries, store.today), raw: g }))
      .filter((g) => !g.missing),
    [store.goals, store.trackerById, store.entries, store.today],
  );

  const byStatus = (s) => evaluated.filter((g) => (g.raw.status ?? 'active') === s);
  const active = byStatus('active');
  const elapsed = yearProgress(Number(store.today.slice(0, 4)), store.today);

  // Every deadline-driven goal shares one expected pace — the calendar — so they
  // all read against a single reference line.
  const racing = active
    .filter((g) => g.type === 'accumulate' || g.type === 'cap' || g.type === 'reach')
    .map((g) => ({ ...g, name: g.title, done: Math.round(Math.min(1, g.pct) * 100) }))
    .sort((a, b) => b.done - a.done);

  const shown = byStatus(tab);

  return (
    <>
      <div className="tiles">
        <StatTile label="Active" value={active.length} foot={`${active.filter((g) => g.pace >= 0.92).length} on pace`} />
        <StatTile label="Ahead" value={active.filter((g) => g.status === 'ahead').length} foot="Running early" />
        <StatTile label="Slipping" value={active.filter((g) => g.status === 'behind' || g.status === 'atRisk').length} foot="Worth a look" />
        <StatTile label="Not judged yet" value={active.filter((g) => !g.enoughData).length} foot="Too little logged to say" />
      </div>

      {racing.length > 0 && (
        <div className="grid">
          <ChartCard
            className="col-12"
            title="Progress against the calendar"
            sub={`The line sits at ${pct(elapsed)} — where a perfectly paced goal would be today`}
            data={racing}
            columns={[
              { key: 'title', label: 'Goal' },
              { key: 'done', label: '% complete', numeric: true },
            ]}
          >
            <ResponsiveContainer width="100%" height={Math.max(240, racing.length * 34 + 40)}>
              <BarChart data={racing} layout="vertical" margin={{ ...chrome.margin, left: 4, right: 48 }}>
                <CartesianGrid {...chrome.grid} vertical horizontal={false} />
                <XAxis type="number" domain={[0, 100]} unit="%" {...chrome.xAxis} />
                <YAxis type="category" dataKey="name" width={148} {...chrome.yAxis} tick={{ fill: chrome.colors.textSecondary, fontSize: 11.5 }} />
                <Tooltip content={<VizTooltip valueFormat={(v) => `${v}%`} />} cursor={chrome.cursor} />
                <ReferenceLine x={Math.round(elapsed * 100)} stroke={chrome.colors.textMuted} strokeWidth={2}
                  label={{ value: 'Today', position: 'top', fill: chrome.colors.textMuted, fontSize: 11 }} />
                <Bar dataKey="done" name="Complete" maxBarSize={20} radius={[0, 4, 4, 0]}
                  label={{ position: 'right', formatter: (v) => `${v}%`, fill: chrome.colors.textSecondary, fontSize: 11 }}>
                  {racing.map((g) => <Cell key={g.id} fill={colors[g.tracker.areaId] ?? chrome.colors.series1} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      )}

      <div className="row">
        <div className="pill-row">
          {['active', 'paused', 'completed', 'archived'].map((s) => (
            <button key={s} className="pill" aria-pressed={tab === s} onClick={() => setTab(s)}>
              {s[0].toUpperCase() + s.slice(1)} ({byStatus(s).length})
            </button>
          ))}
        </div>
        <button className="btn btn--primary" style={{ marginLeft: 'auto' }} onClick={() => setAdding(true)}>
          <Icon name="plus" size={15} /> New goal
        </button>
      </div>

      {shown.length ? (
        <div className="grid">
          {shown.map((ev) => (
            <Card key={ev.id} className="col-6">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <button className="chip link-plain" onClick={() => go({ view: 'area', areaId: ev.tracker.areaId })}>
                  <Icon name={AREA_BY_ID[ev.tracker.areaId]?.icon ?? 'state'} size={13} />
                  {AREA_BY_ID[ev.tracker.areaId]?.name}
                </button>
                <div className="row" style={{ gap: 4 }}>
                  {(ev.raw.status ?? 'active') === 'active' ? (
                    <button className="btn btn--ghost btn--sm" title="Pause this goal" onClick={() => store.updateGoal(ev.id, { status: 'paused' })}>
                      <Icon name="pause" size={14} />
                    </button>
                  ) : (
                    <button className="btn btn--ghost btn--sm" title="Make active again" onClick={() => store.updateGoal(ev.id, { status: 'active' })}>
                      <Icon name="play" size={14} />
                    </button>
                  )}
                  {(ev.raw.status ?? 'active') !== 'completed' && (
                    <button className="btn btn--ghost btn--sm" title="Mark completed" onClick={() => store.updateGoal(ev.id, { status: 'completed' })}>
                      <Icon name="check" size={14} />
                    </button>
                  )}
                  <button className="btn btn--ghost btn--sm" title="Archive" onClick={() => store.updateGoal(ev.id, { status: 'archived' })}>
                    <Icon name="archive" size={14} />
                  </button>
                </div>
              </div>

              <GoalMeter ev={ev} color={colors[ev.tracker.areaId]} onClick={() => go({ view: 'tracker', trackerId: ev.tracker.id })} />

              <p className="small muted" style={{ margin: 0 }}>
                Measured from <button className="link-plain" onClick={() => go({ view: 'tracker', trackerId: ev.tracker.id })}>{ev.tracker.name}</button>
                {' · '}{ev.entryCount} entries in the window
              </p>
            </Card>
          ))}
        </div>
      ) : (
        <Empty>
          {tab === 'active'
            ? 'No active goals. Trackers work perfectly well without them — add one when you actually want to aim at something.'
            : `Nothing ${tab}.`}
        </Empty>
      )}

      {adding && <PickTrackerForGoal onClose={() => setAdding(false)} />}
    </>
  );
}

/** A goal needs something to measure, so choosing the tracker comes first. */
function PickTrackerForGoal({ onClose }) {
  const store = useStore();
  const [trackerId, setTrackerId] = useState('');
  const tracker = store.trackerById[trackerId];

  if (tracker) return <GoalDialog tracker={tracker} onClose={onClose} />;

  return (
    <Modal title="New goal" onClose={onClose} footer={<button className="btn" onClick={onClose}>Cancel</button>}>
      <p className="small muted" style={{ marginTop: -8, marginBottom: 12 }}>
        A goal measures a tracker. Pick what it should watch.
      </p>
      <label className="field">
        <span className="field__label">Tracker</span>
        <Select
          value={trackerId}
          onChange={(e) => setTrackerId(e.target.value)}
          options={[{ value: '', label: 'Choose a tracker…' },
            ...store.liveTrackers.map((t) => ({ value: t.id, label: `${AREA_BY_ID[t.areaId]?.name} · ${t.name}` }))]}
        />
      </label>
      {!store.liveTrackers.length && <Empty>You have no trackers yet. Add one from Explore first.</Empty>}
    </Modal>
  );
}
