import { useEffect, useRef } from 'react';
import Icon from './Icon';
import { STATUS_META, STATUS_META_CAP, goalValueLabel } from '../lib/goals';
import { compact } from '../lib/format';

const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));

/* ------------------------------------------------------------------- card */

export function Card({ title, sub, tools, children, className = '', ...rest }) {
  return (
    <section className={`card ${className}`} {...rest}>
      {(title || tools) && (
        <header className="card__head">
          <div>
            {title && <h3 className="card__title">{title}</h3>}
            {sub && <p className="card__sub">{sub}</p>}
          </div>
          {tools && <div className="card__tools">{tools}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

/* -------------------------------------------------------------- stat tile */

export function StatTile({ label, value, unit, foot, color, delta, deltaLabel }) {
  return (
    <article className="stat">
      <p className="stat__label">
        {color && <span className="swatch swatch--round" style={{ background: color }} />}
        {label}
      </p>
      <p className="stat__value">
        {value}
        {unit && <span className="stat__unit">{unit}</span>}
      </p>
      {(foot || delta != null) && (
        <p className="stat__foot">
          {delta != null && (
            <span className={delta >= 0 ? 'delta--up' : 'delta--down'}>
              {delta >= 0 ? '↑' : '↓'} {Math.abs(delta)}%
            </span>
          )}
          {delta != null && deltaLabel ? <span>{deltaLabel}</span> : null}
          {foot}
        </p>
      )}
    </article>
  );
}

/* ----------------------------------------------------------------- status */

export function StatusBadge({ status, showLabel = true, variant }) {
  const table = variant === 'cap' ? STATUS_META_CAP : STATUS_META;
  const meta = table[status] ?? table.onTrack;
  return (
    <span className={`status status--${meta.token}`}>
      {/* icon + label, never colour alone */}
      <span className="status__icon" aria-hidden="true">{meta.icon}</span>
      {showLabel && meta.label}
    </span>
  );
}

/* ------------------------------------------------------------- goal meter */

/**
 * Takes an *evaluated* goal from `lib/goals`. The hairline marker is the same idea
 * everywhere in the app: where the calendar says you should be today.
 */
export function GoalMeter({ ev, color, onClick, showPace = true }) {
  const isCap = ev.type === 'cap';
  const filled = clamp(ev.pct, 0, 1) * 100;
  const paceAt = clamp(ev.elapsed ?? 1, 0, 1) * 100;
  const scheduled = ev.type !== 'maintain' && ev.type !== 'frequency';

  return (
    <div className="goal">
      <div className="goal__top">
        <span className="goal__name">
          <span className="swatch" style={{ background: color }} />
          {onClick ? (
            <button className="truncate link-plain" onClick={onClick}>{ev.title}</button>
          ) : (
            <span className="truncate">{ev.title}</span>
          )}
        </span>
        <span className="goal__value">{goalValueLabel(ev)}</span>
      </div>

      <div className="meter">
        <div className="meter__fill" style={{ width: `${filled}%`, background: color }} />
        {showPace && scheduled && (
          <div className="meter__pace" style={{ left: `calc(${paceAt}% - 1px)` }} title="Where the calendar says you should be today" />
        )}
      </div>

      <div className="goal__foot">
        {ev.enoughData ? (
          <StatusBadge status={ev.status} variant={isCap ? 'cap' : undefined} />
        ) : (
          <span className="status status--warning"><span className="status__icon" aria-hidden="true">▼</span>Not enough data yet</span>
        )}
        {ev.type === 'frequency'
          ? <span>{ev.periodsHit ?? 0} of {ev.periodsTotal ?? 0} {ev.per === 'month' ? 'months' : 'weeks'} hit</span>
          : <span>{Math.round(ev.pct * 100)}% {isCap ? 'of the limit used' : 'done'}</span>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ ring */

export function ProgressRing({ value, size = 76, stroke = 7, color, track = 'var(--surface-3)', label }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const filled = clamp(value, 0, 1);
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${c * filled} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span
        style={{
          position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
          fontSize: size * 0.24, fontWeight: 620, letterSpacing: '-0.02em',
        }}
      >
        {label ?? `${Math.round(filled * 100)}%`}
      </span>
    </div>
  );
}

/* ----------------------------------------------------------------- rating */

export const Rating = ({ value }) =>
  value ? (
    <span className="rating" title={`${value} out of 5`}>
      {'★'.repeat(value)}
      <span style={{ opacity: 0.32 }}>{'★'.repeat(5 - value)}</span>
    </span>
  ) : (
    <span className="rating muted">—</span>
  );

/* ------------------------------------------------------------------ empty */

export const Empty = ({ children }) => <p className="empty">{children}</p>;

/* ----------------------------------------------------------------- fields */

export function Field({ label, children }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      {children}
    </label>
  );
}

export const NumberInput = (props) => <input className="input" type="number" inputMode="decimal" {...props} />;
export const TextInput = (props) => <input className="input" type="text" {...props} />;
export const DateInput = (props) => <input className="input" type="date" {...props} />;
export const Select = ({ options, ...props }) => (
  <select className="select" {...props}>
    {options.map((o) => (
      <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>
    ))}
  </select>
);

/* ----------------------------------------------------------------- dialog */

export function Modal({ title, onClose, children, footer }) {
  const ref = useRef(null);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector('input, select, button')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <header className="dialog__head">
          <h2 className="dialog__title">{title}</h2>
          <button className="btn btn--ghost btn--sm" style={{ marginLeft: 'auto' }} onClick={onClose} aria-label="Close">
            <Icon name="close" size={16} />
          </button>
        </header>
        {children}
        {footer && <div className="dialog__foot">{footer}</div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ misc */

export const Chip = ({ children, color }) => (
  <span className="chip">
    {color && <span className="swatch swatch--round" style={{ background: color }} />}
    {children}
  </span>
);

export const CompactNumber = ({ value }) => <>{compact(value)}</>;
