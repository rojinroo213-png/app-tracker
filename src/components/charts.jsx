import { useState } from 'react';
import Icon from './Icon';
import { Card, Empty } from './ui';
import { exact } from '../lib/format';
import { useTheme } from '../lib/theme';

/**
 * Every chart in the app is wrapped in this card, which guarantees the three
 * things a chart owes its reader:
 *   1. a legend whenever there is more than one series (identity is never colour alone),
 *   2. a table view of the same numbers (the WCAG-clean twin, and the relief the
 *      light palette's sub-3:1 slots require),
 *   3. a tooltip that enhances rather than gates — every value is also in the table.
 */
export function ChartCard({
  title,
  sub,
  tools,
  series = [],
  data = [],
  xKey,
  xLabel = '',
  columns,
  note,
  children,
  className = '',
}) {
  const [view, setView] = useState('chart');
  const cols = columns ?? [
    { key: xKey, label: xLabel || 'Period' },
    ...series.map((s) => ({ key: s.key, label: s.name, numeric: true })),
  ];

  return (
    <Card
      title={title}
      sub={sub}
      className={className}
      tools={
        <>
          {tools}
          <div className="toggle" role="group" aria-label={`${title} view`}>
            <button className="toggle__btn" aria-pressed={view === 'chart'} onClick={() => setView('chart')} title="Chart view">
              <Icon name="chart" size={14} />
            </button>
            <button className="toggle__btn" aria-pressed={view === 'table'} onClick={() => setView('table')} title="Table view">
              <Icon name="table" size={14} />
            </button>
          </div>
        </>
      }
    >
      {series.length > 1 && view === 'chart' && <Legend items={series} />}

      {data.length === 0 ? (
        <Empty>Nothing logged yet — add an entry and this fills in.</Empty>
      ) : view === 'chart' ? (
        children
      ) : (
        <DataTable rows={data} columns={cols} />
      )}

      {note && view === 'chart' && <p className="card__sub">{note}</p>}
    </Card>
  );
}

export function Legend({ items }) {
  return (
    <ul className="legend" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {items.map((s) => (
        <li key={s.key} className="legend__item">
          <span
            className={`legend__key${s.type === 'line' ? ' legend__key--line' : ''}`}
            style={{ background: s.color }}
          />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

export function DataTable({ rows, columns, maxHeight = 320 }) {
  return (
    <div className="table-wrap scroll-y" style={{ maxHeight }}>
      <table className="table">
        <thead>
          <tr>{columns.map((c) => <th key={c.key} scope="col">{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? r[columns[0].key] ?? i}>
              {columns.map((c) => (
                <td key={c.key}>{c.render ? c.render(r) : c.numeric ? exact(r[c.key]) : (r[c.key] ?? '—')}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------------------------------------------------------- tooltip */

export function VizTooltip({ active, payload, label, unit = '', labelFormat, valueFormat }) {
  if (!active || !payload?.length) return null;
  const rows = payload.filter((p) => p.value != null && p.dataKey);
  return (
    <div className="tip">
      <p className="tip__title">{labelFormat ? labelFormat(label, payload) : label}</p>
      {rows.map((p) => (
        <p className="tip__row" key={p.dataKey}>
          <span className="legend__key" style={{ background: p.color || p.stroke || p.fill }} />
          {p.name}
          <span className="tip__val">
            {valueFormat ? valueFormat(p.value, p) : exact(p.value)}
            {unit && ` ${unit}`}
          </span>
        </p>
      ))}
    </div>
  );
}

/* -------------------------------------------------- shared chart plumbing */

/** Recessive, solid, hairline chrome — never dashed. */
export function useChartChrome() {
  const { colors } = useTheme();
  return {
    colors,
    grid: { stroke: colors.grid, strokeDasharray: '0', vertical: false, strokeWidth: 1 },
    xAxis: {
      tickLine: false,
      axisLine: { stroke: colors.axis },
      tick: { fill: colors.textMuted, fontSize: 11 },
      dy: 4,
      minTickGap: 8,
    },
    yAxis: {
      tickLine: false,
      axisLine: false,
      width: 44,
      tick: { fill: colors.textMuted, fontSize: 11 },
    },
    cursor: { fill: colors.surface3, fillOpacity: 0.45 },
    lineCursor: { stroke: colors.axis, strokeWidth: 1 },
    /** 2px surface-coloured gap between touching fills — the separator is white space, not ink. */
    gap: { stroke: colors.surface1, strokeWidth: 2 },
    /** 2px surface ring so markers stay legible where they cross a line. */
    dot: (color) => ({ r: 4, fill: color, stroke: colors.surface1, strokeWidth: 2 }),
    margin: { top: 8, right: 12, bottom: 4, left: 0 },
  };
}

/** Fixed heights include the x-axis band, so no card ever grows a nested scrollbar. */
export const H = { sm: 190, md: 240, lg: 290 };
