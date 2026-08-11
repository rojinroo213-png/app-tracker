/** Number/label formatting. Big standalone figures stay compact; tables stay exact. */

export const compact = (n) => {
  const v = Number(n) || 0;
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${trim(v / 1_000_000)}M`;
  if (abs >= 10_000) return `${trim(v / 1000)}K`;
  return exact(v);
};

const trim = (n) => Number(n.toFixed(1)).toString();

export const exact = (n) => {
  const v = Number(n) || 0;
  return Number.isInteger(v) ? v.toLocaleString('en-GB') : v.toLocaleString('en-GB', { maximumFractionDigits: 1 });
};

export const pct = (n, digits = 0) => `${(Number(n) * 100).toFixed(digits)}%`;

export const signed = (n, suffix = '%') => `${n > 0 ? '+' : ''}${n}${suffix}`;

/** 135 → "2h 15m" */
export const duration = (minutes) => {
  const m = Math.round(Number(minutes) || 0);
  const h = Math.floor(m / 60);
  return h ? `${h}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`;
};

/** The currency symbol is a profile setting, so it lives here rather than in every caller. */
let CURRENCY = '€';
export const setCurrency = (symbol) => { CURRENCY = symbol || '€'; };
export const currencySymbol = () => CURRENCY;

export const money = (n) => `${CURRENCY}${exact(Math.round(Number(n) || 0))}`;
export const moneyCompact = (n) => `${CURRENCY}${compact(Math.round(Number(n) || 0))}`;
/** Signed, for a net figure that can legitimately go negative. */
export const moneySigned = (n) => `${n < 0 ? '−' : ''}${CURRENCY}${exact(Math.abs(Math.round(Number(n) || 0)))}`;

export const withUnit = (value, unit) => {
  if (unit === 'money') return money(value);
  if (unit === 'steps' || unit === 'words' || unit === 'pages') return `${compact(value)} ${unit}`;
  if (unit === 'h') return `${exact(Math.round(value))}h`;
  return `${exact(Math.round(value * 10) / 10)}${unit === '%' ? '%' : ` ${unit}`}`;
};
