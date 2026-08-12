import { useMemo, useState } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';

import { ChartCard, H, VizTooltip, useChartChrome } from '../components/charts';
import Icon from '../components/Icon';
import { Card, Empty, GoalMeter, Modal, NumberInput, Select, StatTile, TextInput } from '../components/ui';
import { AREA_BY_ID } from '../data/areas';
import { FREQUENCIES, KINDS, PURPOSES } from '../data/taxonomy';
import { GOAL_TYPES, draftGoal, evaluateGoal } from '../lib/goals';
import { absoluteDayAt, addDays, formatDay, weekdayNames } from '../lib/dates';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { useAreaColors } from '../lib/theme';
import {
  aggregate, distribution, entriesFor, fieldOf, formatCompact, formatValue, isNone, isNumericField, series, summarise, unitOf,
} from '../lib/trackers';
import { LogDialog } from './Today';

/**
 * One tracker, in full: what it is, what it has done over time, whatever goal is
 * pointed at it, and every entry ever logged. The tracker exists happily with no
 * goal at all — the goal card is an invitation, not a requirement.
 */
export default function TrackerDetail() {
  const store = useStore();
  const { route, go, back } = useRoute();
  const colors = useAreaColors();
  const chrome = useChartChrome();

  const tracker = store.trackerById[route.trackerId];
  const [grain, setGrain] = useState('month');
  const [logging, setLogging] = useState(null);
  const [goalOpen, setGoalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const mine = useMemo(() => (tracker ? entriesFor(tracker.id, store.entries) : []), [tracker, store.entries]);
  const goal = store.goals.find((g) => g.trackerId === route.trackerId && g.status === 'active');

  if (!tracker) return <Empty>That tracker no longer exists.</Empty>;

  const area = AREA_BY_ID[tracker.areaId];
  const color = colors[tracker.areaId] ?? chrome.colors.series1;
  const field = fieldOf(tracker);
  const numericField = isNumericField(field);
  const ev = goal ? evaluateGoal(goal, tracker, store.entries, store.today) : null;

  const year = store.today.slice(0, 4);
  const from = grain === 'day' ? addDays(store.today, -60) : `${year}-01-01`;
  const rows = series(tracker, store.entries, { grain, from, to: store.today });

  const total = aggregate(tracker, mine, tracker.primary, 'sum');
  const average = aggregate(tracker, mine, tracker.primary, 'avg');
  const latest = aggregate(tracker, mine, tracker.primary, 'latest');

  const categoryFields = tracker.fields.filter((f) => f.type === 'category');
  const restDays = mine.filter(isNone).length;

  return (
    <>
      <div className="row">
        <button className="btn btn--sm" onClick={back}>
          <Icon name="chevron" size={14} style={{ transform: 'rotate(180deg)' }} /> Back
        </button>
        <button className="btn btn--sm" onClick={() => go({ view: 'area', areaId: tracker.areaId })}>
          <Icon name={area?.icon ?? 'state'} size={14} /> {area?.name}
        </button>
        <span style={{ marginLeft: 'auto' }} />
        <button className="btn btn--sm" onClick={() => setSettingsOpen(true)}><Icon name="settings" size={14} /> Settings</button>
        <button className="btn btn--sm btn--primary" onClick={() => setLogging(true)}><Icon name="plus" size={14} /> Log</button>
      </div>

      <div className="tiles">
        <StatTile label="Entries" value={mine.length.toLocaleString('en-GB')} color={color}
          foot={restDays ? `${restDays} recorded as nothing` : mine.length ? `Since ${formatDay(mine[0].date)}` : 'Nothing logged yet'} />
        {numericField && <StatTile label="Latest" value={latest == null ? '—' : formatCompact(field, latest)} foot="Most recent entry" />}
        {numericField && tracker.aggregate !== 'latest' && (
          <StatTile label="Total" value={total == null ? '—' : formatCompact(field, total)} foot="Across the whole record" />
        )}
        {numericField && <StatTile label="Average" value={average == null ? '—' : formatCompact(field, average)} foot="Per entry" />}
        <StatTile label="How it is recorded" value={KINDS[tracker.kind].label} foot={FREQUENCIES[tracker.frequency].label} />
      </div>

      {/* ---- goal, or an invitation to make one ---- */}
      {ev ? (
        <Card title="Goal" sub="A goal points at this tracker — the tracker works fine without it">
          <GoalMeter ev={ev} color={color} />
          <div className="row">
            <button className="btn btn--sm" onClick={() => setGoalOpen(true)}><Icon name="edit" size={14} /> Edit goal</button>
            <button className="btn btn--sm btn--danger" onClick={() => store.deleteGoal(goal.id)}><Icon name="trash" size={14} /> Remove goal</button>
          </div>
        </Card>
      ) : (
        <Card title="No goal on this" sub="Which is a perfectly good place to leave it">
          <p className="small muted" style={{ margin: 0 }}>
            You are observing {tracker.name.toLowerCase()} without aiming at anything. If you later want a target,
            add one — nothing about the tracker itself changes.
          </p>
          <button className="btn btn--sm" style={{ alignSelf: 'flex-start' }} onClick={() => setGoalOpen(true)}>
            <Icon name="target" size={14} /> Add a goal
          </button>
        </Card>
      )}

      {/* ---- history ---- */}
      {numericField && (
        <div className="grid">
          <ChartCard
            className="col-12"
            title="Over time"
            sub={`${AGG_WORD[tracker.aggregate]} of ${field.label.toLowerCase()}`}
            data={rows}
            xKey="label"
            xLabel="Period"
            columns={[{ key: 'label', label: 'Period' }, { key: 'value', label: field.label, numeric: true }, { key: 'count', label: 'Entries', numeric: true }]}
            tools={
              <div className="toggle" role="group" aria-label="Time grain">
                {['day', 'week', 'month'].map((g) => (
                  <button key={g} className="toggle__btn" aria-pressed={grain === g} onClick={() => setGrain(g)}>
                    {g === 'day' ? 'Day' : g === 'week' ? 'Week' : 'Month'}
                  </button>
                ))}
              </div>
            }
          >
            <ResponsiveContainer width="100%" height={H.md}>
              {tracker.aggregate === 'latest' || tracker.aggregate === 'avg' ? (
                <LineChart data={rows} margin={chrome.margin}>
                  <CartesianGrid {...chrome.grid} />
                  <XAxis dataKey="label" {...chrome.xAxis} minTickGap={22} />
                  <YAxis {...chrome.yAxis} width={52} domain={['auto', 'auto']} tickFormatter={(v) => formatCompact(field, v)} />
                  <Tooltip content={<VizTooltip valueFormat={(v) => formatValue(field, v)} />} cursor={chrome.lineCursor} />
                  {ev && ev.type !== 'frequency' && (
                    <ReferenceLine y={goal.target} stroke={chrome.colors.textMuted} strokeWidth={2}
                      label={{ value: 'Target', position: 'insideTopRight', fill: chrome.colors.textMuted, fontSize: 11 }} />
                  )}
                  <Line type="monotone" dataKey="value" name={field.label} stroke={color} strokeWidth={2} dot={false}
                    connectNulls activeDot={chrome.dot(color)} />
                </LineChart>
              ) : (
                <BarChart data={rows.map((r) => ({ ...r, value: r.value ?? 0 }))} margin={chrome.margin}>
                  <CartesianGrid {...chrome.grid} />
                  <XAxis dataKey="label" {...chrome.xAxis} minTickGap={22} />
                  <YAxis {...chrome.yAxis} width={52} tickFormatter={(v) => formatCompact(field, v)} />
                  <Tooltip content={<VizTooltip valueFormat={(v) => formatValue(field, v)} />} cursor={chrome.cursor} />
                  <Bar dataKey="value" name={field.label} fill={color} maxBarSize={24} radius={[4, 4, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </ChartCard>
        </div>
      )}

      {/* ---- cumulative, when a total is the point ---- */}
      {numericField && tracker.aggregate === 'sum' && (
        <div className="grid">
          <ChartCard
            className="col-12"
            title="Adding up"
            sub={goal ? `Against the ${formatValue(field, goal.target)} target` : 'Running total across the year'}
            series={goal ? [
              { key: 'total', name: 'So far', color, type: 'line' },
              { key: 'pace', name: 'Straight line to target', color: chrome.colors.textMuted, type: 'line' },
            ] : []}
            data={cumulative(rows, goal?.target)}
            xKey="label"
            xLabel="Period"
            columns={[{ key: 'label', label: 'Period' }, { key: 'total', label: 'Running total', numeric: true }]}
          >
            <ResponsiveContainer width="100%" height={H.md}>
              <AreaChart data={cumulative(rows, goal?.target)} margin={chrome.margin}>
                <CartesianGrid {...chrome.grid} />
                <XAxis dataKey="label" {...chrome.xAxis} minTickGap={22} />
                <YAxis {...chrome.yAxis} width={52} tickFormatter={(v) => formatCompact(field, v)} />
                <Tooltip content={<VizTooltip valueFormat={(v) => formatValue(field, v)} />} cursor={chrome.lineCursor} />
                {goal && <Line type="monotone" dataKey="pace" name="Straight line to target" stroke={chrome.colors.textMuted} strokeWidth={2} dot={false} activeDot={false} />}
                <Area type="monotone" dataKey="total" name="So far" stroke={color} strokeWidth={2} fill={color} fillOpacity={0.1} activeDot={chrome.dot(color)} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      )}

      {/* ---- category splits, on the axis rather than in colour ---- */}
      {categoryFields.map((cf) => {
        const dist = distribution(tracker, store.entries, cf.key);
        if (!dist.length) return null;
        return (
          <div className="grid" key={cf.key}>
            <ChartCard
              className="col-12"
              title={`By ${cf.label.toLowerCase()}`}
              sub={tracker.aggregate === 'sum' ? `Total ${field.label.toLowerCase()} per ${cf.label.toLowerCase()}` : `How often each ${cf.label.toLowerCase()}`}
              data={dist}
              columns={[{ key: 'name', label: cf.label }, { key: 'value', label: tracker.aggregate === 'sum' ? field.label : 'Times', numeric: true }]}
            >
              <ResponsiveContainer width="100%" height={Math.max(H.sm, dist.length * 30 + 30)}>
                <BarChart data={dist} layout="vertical" margin={{ ...chrome.margin, right: 58 }}>
                  <CartesianGrid {...chrome.grid} vertical horizontal={false} />
                  <XAxis type="number" {...chrome.xAxis} tickFormatter={(v) => formatCompact(field, v)} />
                  <YAxis type="category" dataKey="name" width={104} {...chrome.yAxis} />
                  <Tooltip content={<VizTooltip valueFormat={(v) => (tracker.aggregate === 'sum' ? formatValue(field, v) : v)} />} cursor={chrome.cursor} />
                  <Bar dataKey="value" name={cf.label} fill={color} maxBarSize={20} radius={[0, 4, 4, 0]}
                    label={{ position: 'right', fill: chrome.colors.textSecondary, fontSize: 11, formatter: (v) => (tracker.aggregate === 'sum' ? formatCompact(field, v) : v) }} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        );
      })}

      {/* ---- the raw log ---- */}
      <Card title="Every entry" sub={`${mine.length} logged`}>
        <div className="table-wrap scroll-y">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                {tracker.fields.map((f) => <th key={f.key} scope="col">{f.label}</th>)}
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {[...mine].reverse().map((e) => (
                <tr key={e.id}>
                  <td>{formatDay(e.date, true)}</td>
                  {isNone(e)
                    ? <td colSpan={tracker.fields.length} className="muted">Recorded as nothing that day</td>
                    : tracker.fields.map((f) => <td key={f.key}>{formatValue(f, e.values?.[f.key])}</td>)}
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button className="btn btn--ghost btn--sm" onClick={() => setLogging(e)} aria-label="Edit entry"><Icon name="edit" size={14} /></button>
                    <button className="btn btn--ghost btn--sm btn--danger" onClick={() => store.deleteEntry(e.id)} aria-label="Delete entry"><Icon name="trash" size={14} /></button>
                  </td>
                </tr>
              ))}
              {!mine.length && <tr><td colSpan={tracker.fields.length + 2} className="muted" style={{ padding: '20px 0' }}>Nothing logged yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      {logging && (
        <LogDialog tracker={tracker} entry={logging === true ? null : logging} date={store.today} onClose={() => setLogging(null)} />
      )}
      {goalOpen && <GoalDialog tracker={tracker} goal={goal} onClose={() => setGoalOpen(false)} />}
      {settingsOpen && <TrackerSettings tracker={tracker} onClose={() => setSettingsOpen(false)} />}
    </>
  );
}

const AGG_WORD = { sum: 'Total', avg: 'Average', latest: 'Value', count: 'Times logged' };

const cumulative = (rows, target) => {
  let run = 0;
  const n = rows.length || 1;
  return rows.map((r, i) => {
    run += r.value ?? 0;
    return { ...r, total: Math.round(run * 100) / 100, pace: target != null ? Math.round((target * (i + 1) / n) * 100) / 100 : undefined };
  });
};

/* ---------------------------------------------------------------- dialogs */

export function GoalDialog({ tracker, goal, onClose }) {
  const store = useStore();
  const [draft, setDraft] = useState(() => goal ?? draftGoal(tracker, tracker.aggregate === 'sum' ? 'accumulate' : 'reach', store.today));
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  const field = fieldOf(tracker, draft.field);
  const spec = GOAL_TYPES[draft.type];

  const save = () => {
    const payload = { ...draft, target: Number(draft.target), baseline: draft.baseline === '' ? undefined : Number(draft.baseline), trackerId: tracker.id };
    if (goal) store.updateGoal(goal.id, payload);
    else store.addGoal(payload);
    onClose();
  };

  return (
    <Modal
      title={goal ? 'Edit goal' : `Add a goal for ${tracker.name}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn--primary" onClick={save} disabled={!Number(draft.target)}>
            <Icon name="check" size={15} /> {goal ? 'Save' : 'Add goal'}
          </button>
        </>
      }
    >
      <div className="stack">
        <label className="field">
          <span className="field__label">What kind of goal?</span>
          <Select value={draft.type} onChange={(e) => set('type', e.target.value)}
            options={Object.entries(GOAL_TYPES).map(([k, v]) => ({ value: k, label: v.label }))} />
        </label>
        {spec && <p className="small muted" style={{ margin: 0 }}>{spec.blurb}. For example: {spec.example}.</p>}

        <label className="field">
          <span className="field__label">Name it</span>
          <TextInput value={draft.title} onChange={(e) => set('title', e.target.value)} />
        </label>

        <div className="form-grid">
          <label className="field">
            <span className="field__label">
              Target{field.type === 'duration' ? ' (minutes)' : field.unit ? ` (${field.unit})` : ''}
            </span>
            <NumberInput value={draft.target} onChange={(e) => set('target', e.target.value)} />
          </label>

          {draft.type === 'reach' && (
            <label className="field">
              <span className="field__label">Starting from</span>
              <NumberInput value={draft.baseline ?? ''} onChange={(e) => set('baseline', e.target.value)} />
            </label>
          )}

          {draft.type === 'frequency' && (
            <label className="field">
              <span className="field__label">Per</span>
              <Select value={draft.per} onChange={(e) => set('per', e.target.value)}
                options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />
            </label>
          )}

          {draft.type === 'maintain' && (
            <label className="field">
              <span className="field__label">Direction</span>
              <Select value={draft.direction} onChange={(e) => set('direction', e.target.value)}
                options={[{ value: 'above', label: 'At least this' }, { value: 'below', label: 'At most this' }]} />
            </label>
          )}

          {spec?.needs.includes('deadline') && (
            <label className="field">
              <span className="field__label">By</span>
              <input className="input" type="date" value={draft.deadline ?? ''} onChange={(e) => set('deadline', e.target.value)} />
            </label>
          )}
        </div>
      </div>
    </Modal>
  );
}

function TrackerSettings({ tracker, onClose }) {
  const store = useStore();
  const [draft, setDraft] = useState({ ...tracker });
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));
  // Functional form, so consecutive taps each see the previous selection.
  const toggleDay = (position) => setDraft((d) => {
    const day = absoluteDayAt(position);           // store the calendar day, not the column
    const days = d.daysOfWeek ?? [];
    return { ...d, daysOfWeek: days.includes(day) ? days.filter((x) => x !== day) : [...days, day].sort() };
  });

  const save = () => {
    store.updateTracker(tracker.id, {
      name: draft.name, frequency: draft.frequency, purpose: draft.purpose, required: draft.required, daysOfWeek: draft.daysOfWeek,
    });
    onClose();
  };

  const remove = () => {
    if (window.confirm(`Delete "${tracker.name}" and everything logged against it? This cannot be undone.`)) {
      store.deleteTracker(tracker.id);
      onClose();
    }
  };

  return (
    <Modal
      title="Tracker settings"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn--danger" style={{ marginRight: 'auto' }} onClick={remove}><Icon name="trash" size={14} /> Delete</button>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn--primary" onClick={save}><Icon name="check" size={15} /> Save</button>
        </>
      }
    >
      <div className="stack">
        <label className="field">
          <span className="field__label">Name</span>
          <TextInput value={draft.name} onChange={(e) => set('name', e.target.value)} />
        </label>

        <div className="form-grid">
          <label className="field">
            <span className="field__label">How often</span>
            <Select value={draft.frequency} onChange={(e) => set('frequency', e.target.value)}
              options={Object.entries(FREQUENCIES).map(([k, v]) => ({ value: k, label: v.label }))} />
          </label>
          <label className="field">
            <span className="field__label">Why you track it</span>
            <Select value={draft.purpose} onChange={(e) => set('purpose', e.target.value)}
              options={Object.entries(PURPOSES).map(([k, v]) => ({ value: k, label: v.label }))} />
          </label>
        </div>

        {draft.frequency === 'custom' && (
          <div>
            <p className="field__label" style={{ marginBottom: 6 }}>Which days</p>
            <div className="pill-row">
              {weekdayNames().map((d, i) => (
                <button key={d} className="pill" aria-pressed={(draft.daysOfWeek ?? []).includes(absoluteDayAt(i))}
                  onClick={() => toggleDay(i)}>
                  {d}
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="switch">
          <input type="checkbox" checked={draft.required} onChange={(e) => set('required', e.target.checked)} />
          <span className="switch__track" />
          <span className="small">Count it among today's planned entries</span>
        </label>
        <p className="small muted" style={{ margin: 0 }}>
          Optional trackers still appear on your daily page — they just never count as missing.
        </p>
      </div>
    </Modal>
  );
}

export { summarise };
