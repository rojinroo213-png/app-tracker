import DemoBanner from './components/DemoBanner';
import Icon from './components/Icon';
import { AREA_BY_ID } from './data/areas';
import { formatDay } from './lib/dates';
import { useRoute } from './lib/router';
import { useStore } from './lib/store';
import { useTheme } from './lib/theme';

import AreaDetail from './views/AreaDetail';
import Explore from './views/Explore';
import GoalsView from './views/GoalsView';
import Insights from './views/Insights';
import Onboarding from './views/Onboarding';
import Profile from './views/Profile';
import Today from './views/Today';
import TrackerDetail from './views/TrackerDetail';

/**
 * Five primary destinations, as the IA calls for. Area and tracker pages are
 * *inside* Explore rather than beside it — they are reached by drilling in, and
 * the nav keeps showing Explore as the current section while you are down there.
 */
const NAV = [
  { id: 'today', label: 'Today', icon: 'check' },
  { id: 'explore', label: 'Explore', icon: 'explore' },
  { id: 'goals', label: 'Goals', icon: 'target' },
  { id: 'insights', label: 'Insights', icon: 'insights' },
  { id: 'profile', label: 'Profile', icon: 'settings' },
];

const VIEWS = {
  today: { Component: Today, title: 'Today', sub: 'Everything relevant to the day you are in' },
  explore: { Component: Explore, title: 'Explore', sub: 'Your life areas, and everything you could track' },
  area: { Component: AreaDetail, title: 'Area', sub: '' },
  tracker: { Component: TrackerDetail, title: 'Tracker', sub: '' },
  goals: { Component: GoalsView, title: 'Goals', sub: 'What you are aiming at, separately from what you track' },
  insights: { Component: Insights, title: 'Insights', sub: 'Patterns in your own record, and the reviews built from it' },
  profile: { Component: Profile, title: 'Profile', sub: 'You, your trackers and the system around them' },
};

/** Which nav item should look current for a given route. */
const SECTION_OF = { area: 'explore', tracker: 'explore' };

/**
 * A quiet dot rather than a banner: sync is background work, and the only states
 * worth interrupting for are "there is a problem" and "you are offline".
 */
function SyncDot({ sync, onClick }) {
  if (!sync || sync.status === 'off') return null;
  const meta = {
    idle: { tone: 'good', text: 'Synced' },
    syncing: { tone: 'good', text: 'Syncing…' },
    offline: { tone: 'warning', text: 'Offline' },
    error: { tone: 'critical', text: 'Sync problem' },
    signedOut: { tone: 'muted', text: 'Not syncing' },
  }[sync.status] ?? { tone: 'muted', text: '' };

  return (
    <button className="chip link-plain sync-dot" onClick={onClick} title={sync.message || meta.text}>
      <span className={`dot-status sync-dot__light sync-dot__light--${meta.tone}${sync.status === 'syncing' ? ' is-working' : ''}`} />
      <span className="hide-phone">{meta.text}</span>
    </button>
  );
}

function NavButton({ item, active, onSelect }) {
  return (
    <button className="nav__item" aria-current={active ? 'page' : undefined} onClick={() => onSelect(item.id)}>
      <Icon name={item.icon} size={16} />
      {item.label}
    </button>
  );
}

export default function App() {
  const store = useStore();
  const { route, go } = useRoute();
  const { theme, toggleTheme } = useTheme();

  if (!store.profile.onboarded) return <Onboarding />;

  const spec = VIEWS[route.view] ?? VIEWS.today;
  const Current = spec.Component;
  const section = SECTION_OF[route.view] ?? route.view;

  const title = route.view === 'area'
    ? AREA_BY_ID[route.areaId]?.name ?? 'Area'
    : route.view === 'tracker'
      ? store.trackerById[route.trackerId]?.name ?? 'Tracker'
      : spec.title;

  const sub = route.view === 'area'
    ? AREA_BY_ID[route.areaId]?.blurb ?? ''
    : route.view === 'tracker'
      ? `${AREA_BY_ID[store.trackerById[route.trackerId]?.areaId]?.name ?? ''} · ${store.trackerById[route.trackerId]?.subArea ?? ''}`
      : spec.sub;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand__mark">{(store.profile.name || 'L')[0].toUpperCase()}</span>
          <span>
            <span className="brand__name">Life Dashboard</span>
            <br />
            <span className="brand__year">{store.profile.name || 'Your record'}</span>
          </span>
        </div>

        <nav className="nav" aria-label="Sections">
          {NAV.map((item) => (
            <NavButton key={item.id} item={item} active={section === item.id} onSelect={go} />
          ))}
        </nav>

        <div className="sidebar__footer">
          <button className="nav__item" onClick={toggleTheme}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
            {theme === 'dark' ? 'Light theme' : 'Dark theme'}
          </button>
        </div>
      </aside>

      <div className="main">
        <nav className="mobile-nav" aria-label="Sections">
          {NAV.map((item) => (
            <NavButton key={item.id} item={item} active={section === item.id} onSelect={go} />
          ))}
        </nav>

        <header className="topbar">
          <div style={{ minWidth: 0 }}>
            <h1 className="topbar__title">{title}</h1>
            {sub && <p className="topbar__sub">{sub}</p>}
          </div>
          <div className="topbar__actions">
            {route.view !== 'today' && (
              <button className="btn btn--primary" onClick={() => go('today')}>
                <Icon name="plus" size={15} /> Log today
              </button>
            )}
            <SyncDot sync={store.sync} onClick={() => go('profile')} />
            <span className="chip hide-phone">{formatDay(store.today, true)}</span>
            <button className="btn" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
            </button>
          </div>
        </header>

        <main className="content">
          <DemoBanner />
          <Current />
        </main>
      </div>
    </div>
  );
}
