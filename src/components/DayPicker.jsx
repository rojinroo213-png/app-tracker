import { useMemo, useState } from 'react';
import Icon from './Icon';
import { Modal } from './ui';
import {
  addMonths, formatDay, monthGrid, monthLabel, startOfMonth, weekdayNames,
} from '../lib/dates';
import { useTheme } from '../lib/theme';

/**
 * A month calendar for going back and filling a day in.
 *
 * The point of this is not merely to reach an old date — the arrows already did
 * that, one tediously at a time. It is to *see which days are thin*, so the days
 * you forgot are findable rather than remembered. Each cell is shaded by how much
 * it holds, and marked when something you said you'd track was never logged.
 */
export default function DayPicker({ value, today, density = {}, missedFor = () => 0, onPick, onClose }) {
  const { colors } = useTheme();
  const [anchor, setAnchor] = useState(() => startOfMonth(value));

  const cells = useMemo(() => monthGrid(anchor), [anchor]);
  const month = anchor.slice(0, 7);
  const atCurrentMonth = month >= today.slice(0, 7);

  const busiest = Math.max(1, ...cells.map((d) => density[d] ?? 0));
  const ramp = [colors.seq100, colors.seq200, colors.seq300, colors.seq400, colors.seq500, colors.seq600];
  const shade = (n) => (n ? ramp[Math.min(5, Math.floor((n / busiest) * 5.999))] : null);

  return (
    <Modal
      title="Pick a day"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn--primary" onClick={() => { onPick(today); onClose(); }}>
            Jump to today
          </button>
        </>
      }
    >
      <div className="cal">
        <div className="cal__head">
          <button className="btn btn--sm" onClick={() => setAnchor(addMonths(anchor, -1))} aria-label="Previous month">
            <Icon name="chevron" size={14} style={{ transform: 'rotate(180deg)' }} />
          </button>
          <span className="cal__month">{monthLabel(anchor)}</span>
          <button
            className="btn btn--sm"
            onClick={() => setAnchor(addMonths(anchor, 1))}
            disabled={atCurrentMonth}
            aria-label="Next month"
          >
            <Icon name="chevron" size={14} />
          </button>
        </div>

        <div className="cal__grid cal__grid--head" aria-hidden="true">
          {weekdayNames().map((d) => <span key={d} className="cal__dow">{d[0]}</span>)}
        </div>

        <div className="cal__grid" role="grid">
          {cells.map((d) => {
            const outside = d.slice(0, 7) !== month;
            const future = d > today;
            const n = density[d] ?? 0;
            const gaps = future ? 0 : missedFor(d);
            const bg = shade(n);

            return (
              <button
                key={d}
                role="gridcell"
                className={[
                  'cal__day',
                  outside && 'is-outside',
                  d === value && 'is-selected',
                  d === today && 'is-today',
                  future && 'is-future',
                ].filter(Boolean).join(' ')}
                disabled={future}
                aria-label={`${formatDay(d, true)}${n ? `, ${n} logged` : ', nothing logged'}${gaps ? `, ${gaps} missed` : ''}`}
                aria-current={d === today ? 'date' : undefined}
                onClick={() => { onPick(d); onClose(); }}
              >
                <span className="cal__num" style={bg && !outside ? { background: bg, color: readable(bg) } : undefined}>
                  {Number(d.slice(8, 10))}
                </span>
                {/* A dot only where something planned went unlogged — an empty day you
                    never intended to fill is not a failure and gets no mark. */}
                {gaps > 0 && !future && <span className="cal__gap" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div className="cal__legend">
          <span className="row" style={{ gap: 6 }}>
            <span className="muted">Quiet</span>
            <span className="cal__swatch" />
            {ramp.map((c) => <span key={c} className="cal__swatch" style={{ background: c }} />)}
            <span className="muted">Busy</span>
          </span>
          <span className="row" style={{ gap: 6 }}>
            <span className="cal__gap" />
            <span className="muted">Something planned was missed</span>
          </span>
        </div>
      </div>
    </Modal>
  );
}

/** Ink or white on a shaded cell, so the number stays legible at both ends. */
const readable = (hex) => {
  if (!hex || hex[0] !== '#') return undefined;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) > 0.42 ? '#0b0b0b' : '#ffffff';
};
