import { catVars } from './ui';

/** Simple bars: one value per bucket, the tallest labelled, every value readable on hover or by screen reader. */
export function Bars({ data, cat, unit = '' }) {
  const max = Math.max(...data.map((d) => d.value), 0);
  const top = max > 0 ? data.findIndex((d) => d.value === max) : -1;
  return (
    <div className="bars" style={cat ? catVars(cat) : undefined}>
      {data.map((d, i) => (
        <div key={i} className="bar-col" title={`${d.label}: ${d.value.toLocaleString()} ${unit}`}>
          <div className="bar-space">
            {i === top && <b>{d.value.toLocaleString()}</b>}
            <i style={{ height: max ? `${Math.max(d.value ? 4 : 1, (d.value / max) * 100)}%` : '2px' }} data-zero={!d.value} />
          </div>
          <span aria-hidden="true">{d.label}</span>
          <em className="sr-only">{d.label}: {d.value} {unit}</em>
        </div>
      ))}
    </div>
  );
}

/** Horizontal breakdown, largest first. */
export function Breakdown({ rows, cat, format = (v) => v }) {
  const max = Math.max(...rows.map((r) => r[1]), 0) || 1;
  return (
    <div className="breakdown" style={cat ? catVars(cat) : undefined}>
      {rows.map(([label, value, rowCat, onClick]) => (
        <button key={label} type="button" style={rowCat ? catVars(rowCat) : undefined} onClick={onClick} disabled={!onClick}>
          <span>{label}</span>
          <div><i style={{ width: `${(value / max) * 100}%` }} /></div>
          <b>{format(value)}</b>
        </button>
      ))}
    </div>
  );
}
