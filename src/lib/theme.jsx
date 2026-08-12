import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useStore } from './store';

/**
 * Theme + resolved palette.
 *
 * The stylesheet owns the colours; this hook reads them back as real hex values
 * so SVG marks never depend on `var()` resolving inside presentation attributes.
 * Both themes are selected sets — the dark steps are validated against the dark
 * surface, not derived by inverting the light ones.
 */

const KEY = 'life-dashboard:theme';
const ThemeContext = createContext(null);

const TOKENS = {
  series1: '--series-1',
  series2: '--series-2',
  series3: '--series-3',
  series4: '--series-4',
  series5: '--series-5',
  series6: '--series-6',
  series7: '--series-7',
  ord1: '--ord-1',
  ord2: '--ord-2',
  ord3: '--ord-3',
  ord4: '--ord-4',
  ord5: '--ord-5',
  seq100: '--seq-100',
  seq200: '--seq-200',
  seq300: '--seq-300',
  seq400: '--seq-400',
  seq500: '--seq-500',
  seq600: '--seq-600',
  good: '--status-good',
  warning: '--status-warning',
  serious: '--status-serious',
  critical: '--status-critical',
  textPrimary: '--text-primary',
  textSecondary: '--text-secondary',
  textMuted: '--text-muted',
  grid: '--grid-line',
  axis: '--axis-line',
  surface1: '--surface-1',
  surface2: '--surface-2',
  surface3: '--surface-3',
};

const readTokens = () => {
  const cs = getComputedStyle(document.documentElement);
  return Object.fromEntries(Object.entries(TOKENS).map(([k, v]) => [k, cs.getPropertyValue(v).trim()]));
};

const systemTheme = () => (window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark');

/** `mode` is the preference — the resolved `theme` follows the system when asked to. */
const initialMode = () => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch { /* private mode */ }
  return 'system';
};

const resolve = (mode) => (mode === 'system' ? systemTheme() : mode);

export function ThemeProvider({ children }) {
  // The theme is stamped before the first paint, so `colors` is already populated on
  // the first render — charts never draw a frame with undefined series colours.
  const [mode, setMode] = useState(() => {
    const m = initialMode();
    document.documentElement.setAttribute('data-theme', resolve(m));
    return m;
  });
  const [theme, setTheme] = useState(() => resolve(initialMode()));
  const [colors, setColors] = useState(readTokens);

  useEffect(() => {
    const applied = resolve(mode);
    document.documentElement.setAttribute('data-theme', applied);
    setTheme(applied);
    try { localStorage.setItem(KEY, mode); } catch { /* private mode */ }
    setColors(readTokens());
  }, [mode]);

  // Follow the device when set to system — including a change made while open.
  useEffect(() => {
    if (mode !== 'system') return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => {
      const applied = systemTheme();
      document.documentElement.setAttribute('data-theme', applied);
      setTheme(applied);
      setColors(readTokens());
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [mode]);

  const value = useMemo(
    () => ({
      theme, mode, colors, setMode,
      // The header button flips what you can currently see, and in doing so leaves
      // "follow the system" behind — which is what tapping it plainly means.
      toggleTheme: () => setMode(theme === 'dark' ? 'light' : 'dark'),
    }),
    [theme, mode, colors],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () =>
  useContext(ThemeContext) ?? { theme: 'dark', mode: 'system', colors: {}, setMode: () => {}, toggleTheme: () => {} };

/** Categorical slot 1-6 → resolved hex. Slots follow the entity, never the row order. */
export const useSeries = () => {
  const { colors } = useTheme();
  return [colors.series1, colors.series2, colors.series3, colors.series4, colors.series5, colors.series6, colors.series7];
};

/**
 * Five ordinal steps, smallest → largest. Valid only where the marks are genuinely
 * ranked (the spending donut, sorted by amount) and identity is carried by direct
 * labels rather than hue.
 */
export const useOrdinal = () => {
  const { colors } = useTheme();
  return [colors.ord1, colors.ord2, colors.ord3, colors.ord4, colors.ord5];
};

/**
 * `{ health: '#3987e5', … }` — resolved from the slot stored when the area was
 * activated, so an area keeps its hue whatever else is on screen and whatever
 * order things happen to be in. Areas past the eighth have no slot and fall back
 * to a neutral: their identity is the icon and the name, which never runs out.
 */
export const useAreaColors = () => {
  const { colors } = useTheme();
  const { areas } = useStore();
  return useMemo(
    () => Object.fromEntries(
      Object.entries(areas ?? {}).map(([id, a]) => [id, a.slot ? colors[`series${a.slot}`] : colors.textMuted]),
    ),
    [areas, colors],
  );
};

/** The colour an area would use, without needing the hook (charts, one-offs). */
export const slotColor = (colors, slot) => (slot ? colors[`series${slot}`] : colors.textMuted);
