import { useEffect, useRef } from 'react';
import Icon from './Icon';
import { CAT } from '../data/categories';
import { useOverlay } from '../lib/overlay';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';

export const catVars = (id) => {
  const name = CAT[id]?.color ?? id;
  return {
    '--c-fill': `var(--cat-${name}-fill)`, '--c-soft': `var(--cat-${name}-soft)`,
    '--c-mid': `var(--cat-${name}-mid)`, '--c-deep': `var(--cat-${name}-deep)`,
  };
};

export const Mascot = ({ mood = 'hello', size = 140, className = '' }) => (
  <img className={`mascot ${className}`} src={`/mascot/${mood}.webp`} width={size} height={size} alt="" />
);

/** A category's picture: artwork for the built-in ones, the chosen icon for added ones. */
export const Art = ({ name, size = 108 }) => (
  <span className={`art${CAT[name]?.custom ? ' icon-art' : ''}`} style={{ width: size, height: size, ...catVars(name === 'day' ? 'home' : name) }}>
    {CAT[name]?.custom ? <Icon name={CAT[name].icon} size={Math.round(size * 0.46)} /> : <img src={`/art/${name}.webp`} alt="" />}
  </span>
);

export function Wordmark({ height = 30 }) {
  return (
    <svg className="wordmark" height={height} viewBox="0 0 262 120" fill="none" stroke="currentColor" strokeWidth="11.5" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Buddy">
      <path d="M12 16V80M12 16H28C39 16 44 22 44 30C44 39 38 46 28 46H12M12 46H30C42 46 49 53 49 63C49 73 41 80 29 80H12" />
      <path d="M68 43V64C68 74 74 80 83 80C92 80 98 74 98 64M98 43V64C98 76 108 80 129 80" />
      <circle cx="129" cy="61" r="19" />
      <path d="M148 16V66C148 77 160 80 178 80" />
      <circle cx="178" cy="61" r="19" />
      <path d="M197 16V68C197 75 200 80 206 80M218 43V63C218 74 224 80 233 80C242 80 248 74 248 63M248 43V87C248 100 239 107 228 107C221 107 217 105 214 102" />
    </svg>
  );
}

export const Logo = () => <img className="logo" src="/mascot/logo.webp" width="46" height="46" alt="" />;

export function AppHeader() {
  const { go } = useRoute();
  const { open } = useOverlay();
  return (
    <header className="app-header">
      <button className="brand" onClick={() => open('menu')} aria-label="Open menu"><Logo /><Wordmark /><Icon name="chevron" size={14} className="brand-more" /></button>
      <div className="row gap-s">
        <button className="round" onClick={() => go('notifications')} aria-label="Notifications"><Icon name="bell" /></button>
        <button className="round" onClick={() => go('settings')} aria-label="Settings"><Icon name="settings" /></button>
      </div>
    </header>
  );
}

/** A page with its tinted top, title and optional action button. */
export function Page({ tint = 'sky', title, sub, action, back, children, wide }) {
  const router = useRoute();
  return (
    <div className={`page tint-${tint}${wide ? ' wide' : ''}`}>
      {back ? (
        <header className="back-header">
          <button className="round" onClick={() => (router.canGoBack ? router.back() : router.go(back))} aria-label="Back"><Icon name="back" /></button>
          <h1>{title}</h1>
        </header>
      ) : (
        <>
          <AppHeader />
          {title && (
            <div className="page-title">
              <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
              {action}
            </div>
          )}
        </>
      )}
      <main>{children}</main>
    </div>
  );
}

export const Segmented = ({ options, value, onChange }) => (
  <div className="segmented" role="tablist">
    {options.map(([id, label]) => (
      <button key={id} role="tab" aria-selected={value === id} onClick={() => onChange(id)}>{label}</button>
    ))}
  </div>
);

export function Chips({ options, value, onChange, coloured, wrap }) {
  const row = useRef(null);
  // In a single scrolling row, keep the chosen chip where it can be seen.
  useEffect(() => {
    const box = row.current;
    const on = box?.querySelector('[aria-pressed="true"]');
    if (!on || wrap) return;
    const at = on.getBoundingClientRect().left - box.getBoundingClientRect().left;
    if (at < 0 || at + on.offsetWidth > box.clientWidth) box.scrollLeft += at - (box.clientWidth - on.offsetWidth) / 2;
  }, [value, wrap]);
  return (
    <div className={`chips${wrap ? ' wrap' : ''}`} ref={row}>
      {options.map(([id, label]) => (
        <button key={id} type="button" aria-pressed={value === id} className={coloured && CAT[id] ? 'coloured' : ''} style={coloured && CAT[id] ? catVars(id) : undefined} onClick={() => onChange(id)}>{label}</button>
      ))}
    </div>
  );
}

export const Summary = ({ items }) => (
  <div className="summary">
    {items.map(([value, label, icon, tint]) => (
      <div key={label} className={`card stat wash-${tint}`}>
        {icon && <Icon name={icon} size={14} className="corner" />}
        <strong>{value}</strong>
        <span>{label}</span>
      </div>
    ))}
  </div>
);

export const Section = ({ title, action, onAction, children }) => (
  <section className="section">
    {title && (
      <div className="section-head">
        <h2>{title}</h2>
        {action && <button className="link" onClick={onAction}>{action}</button>}
      </div>
    )}
    {children}
  </section>
);

export const Badge = ({ cat }) => (CAT[cat] ? <span className="badge" style={catVars(cat)}>{CAT[cat].short || CAT[cat].name}</span> : null);
export const Priority = ({ value }) => (value ? <span className={`badge p${value}`}>P{value}</span> : null);

export const CatIcon = ({ cat }) => {
  const { profile } = useStore();
  if (!profile.showIcons || !CAT[cat]) return null;
  return <span className="cat-icon" style={catVars(cat)}><Icon name={CAT[cat].icon} size={17} /></span>;
};

export const Bar = ({ pct, cat }) => (
  <div className="bar" style={cat ? catVars(cat) : undefined}><i style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></div>
);

export const Check = ({ on, missed, onClick, label }) => (
  <button type="button" className={`check${missed && !on ? ' missed' : ''}`} aria-pressed={on} aria-label={label} onClick={(e) => { e.stopPropagation(); onClick(); }}>
    {on ? <Icon name="check" size={14} /> : missed && <Icon name="close" size={12} />}
  </button>
);

export const Toggle = ({ on, onChange, label }) => (
  <button className="toggle" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}><i /></button>
);

export const Row = ({ icon, cat, title, sub, onClick, trailing }) => (
  <button type="button" className="list-row" onClick={onClick}>
    {cat ? <span className="cat-icon" style={catVars(cat)}><Icon name={icon || CAT[cat]?.icon} size={17} /></span> : null}
    <span className="grow"><strong>{title}</strong>{sub && <small>{sub}</small>}</span>
    {trailing ?? <Icon name="chevron" size={16} className="muted" />}
  </button>
);

export function Empty({ mood, art, title, body, button, onClick, tint = 'sky', children }) {
  return (
    <div className={`card empty wash-${tint}`}>
      {art ? <Art name={art} size={132} /> : <Mascot mood={mood} size={172} />}
      <h2>{title}</h2>
      <p>{body}</p>
      {button && <button className="btn primary" onClick={onClick}>{button}</button>}
      {children}
    </div>
  );
}

/** Bottom sheet on a phone, centred dialog on larger screens. */
export function Sheet({ title, onClose, children, tint = 'sky', art }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement;
    ref.current?.focus();
    const key = (e) => { if (e.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', key);
    document.body.classList.add('locked');
    return () => { document.removeEventListener('keydown', key); document.body.classList.remove('locked'); previous?.focus?.(); };
  }, []);
  return (
    <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`sheet tint-${tint}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="sheet-head">
          {art && <Art name={art} size={44} />}
          <h2>{title}</h2>
          <button className="round" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const Need = () => <b className="need" aria-hidden="true">*</b>;

export const Field = ({ label, children, half, needed, filled }) => (
  <label className={`field${half ? ' half' : ''}`} data-filled={filled || undefined}>
    {label && <span>{label}{needed && <Need />}</span>}
    {children}
    {needed && <small className="need-msg">This one is needed.</small>}
  </label>
);
