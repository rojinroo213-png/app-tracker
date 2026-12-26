import { useEffect, useState } from 'react';
import Icon from './components/Icon';
import Sheets, { MENU } from './components/Sheets';
import { Logo, Wordmark } from './components/ui';
import { cloudConfigured } from './lib/cloud';
import { finishSpotify, readConnections, refreshGoogle, refreshSpotify } from './lib/connect';
import { useReminders } from './lib/hooks';
import { useOverlay } from './lib/overlay';
import { useRoute } from './lib/router';
import { useStore } from './lib/store';
import Auth, { NewPassword, Splash } from './views/Auth';
import Calendar from './views/Calendar';
import Goals, { GoalDetail } from './views/Goals';
import Habits, { HabitDetail } from './views/Habits';
import History from './views/History';
import Home from './views/Home';
import Insights, { CategoryInsight } from './views/Insights';
import Notifications from './views/Notifications';
import Planning from './views/Planning';
import Profile from './views/Profile';
import Projects, { ProjectDetail } from './views/Projects';
import Settings from './views/Settings';
import Tasks, { EventDetail, TaskDetail } from './views/Tasks';
import Welcome from './views/Welcome';

const VIEWS = {
  home: Home, history: History, calendar: Calendar, tasks: Tasks, task: TaskDetail, event: EventDetail, planning: Planning,
  projects: Projects, project: ProjectDetail, goals: Goals, goal: GoalDetail, insights: Insights, insight: CategoryInsight,
  notifications: Notifications, profile: Profile, settings: Settings, habits: Habits, habit: HabitDetail,
};

/** Which navigation item stays lit for each screen. */
const SECTION = { task: 'tasks', event: 'calendar', project: 'projects', goal: 'goals', insight: 'insights', habit: 'habits' };

export default function App() {
  const store = useStore();
  const { profile } = store;
  const { route, go } = useRoute();
  const { open, notify } = useOverlay();
  const [offline, setOffline] = useState(false);
  const [dontWait, setDontWait] = useState(false);
  useTheme(profile);
  useReminders(store.tasks, store.events, profile.notify.reminders);

  // Finish a Spotify sign-in, and quietly refresh whatever is still signed in.
  useEffect(() => {
    finishSpotify()
      .then((signedIn) => {
        if (signedIn) go('settings', { section: 'connections' });
        else if (readConnections().spotify?.token) refreshSpotify().catch(() => {});
      })
      .catch((err) => notify('Spotify did not connect', { body: err.message, mood: 'confused' }));
    ['calendar', 'gmail'].forEach((k) => refreshGoogle(k).catch(() => {}));
  }, []);

  // With sync switched on, the account comes first. Sample data is the one way past it.
  const { sync } = store;
  if (cloudConfigured && !store.isDemo) {
    // A device that has signed in before opens straight away, with or without a connection.
    if (!sync.ready && !sync.remembered) return <Splash />;
    if (!sync.user && !sync.remembered && !offline) return <><Auth onOffline={() => setOffline(true)} /><Toast /></>;
    if (sync.user && sync.recovering) return <><NewPassword onDone={store.endRecovery} /><Toast /></>;
    // A new device waits for the account before deciding whether this person is new.
    if (sync.user && !profile.onboarded && !dontWait) {
      const failed = sync.status === 'error' || sync.status === 'offline';
      if (failed || !sync.synced) {
        return <Splash message={failed ? sync.message : 'Getting your things…'} onRetry={failed ? store.syncNow : null} onSkip={failed ? () => setDontWait(true) : null} />;
      }
    }
  }

  const welcome = route.view === 'welcome' || route.view === 'areas' || (!profile.onboarded && route.view !== 'settings');
  if (welcome) return <><Welcome /><Toast /></>;

  const View = VIEWS[route.view] ?? Home;
  const active = SECTION[route.view] ?? route.view;
  const link = (view, icon, label) => (
    <button key={view} aria-current={active === view ? 'page' : undefined} onClick={() => go(view)}>
      <Icon name={icon} size={20} /><span>{label}</span>
    </button>
  );

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Main">
        <button className="brand" onClick={() => go('home')} aria-label="Home"><Logo /><Wordmark height={30} /></button>
        <button className="btn primary add" onClick={() => open('add')}><Icon name="plus" /><span>Add</span></button>
        {MENU.map((m) => link(...m))}
      </nav>
      <div className="content">
        {store.isDemo && (
          <div className="demo">Sample data <button onClick={() => { store.leaveSample(); go('home'); }}>Leave</button></div>
        )}
        <View key={`${route.view}-${route.id ?? route.section ?? route.tab ?? route.mode ?? ''}-${route.date ?? ''}`} />
      </div>
      <nav className="tabbar" aria-label="Main">
        {link('home', 'home', 'Home')}
        {link('history', 'history', 'Log history')}
        <button className="fab" aria-label="Add" onClick={() => open('add')}><Icon name="plus" size={26} /></button>
        {link('insights', 'insights', 'Insights')}
        {link('profile', 'user', 'Profile')}
      </nav>
      <Sheets />
      <Toast />
    </div>
  );
}

function Toast() {
  const { toast, dismiss } = useOverlay();
  return (
    <div className="toast-area" role="status" aria-live="polite">
      {toast && (
        <div className="toast">
          <img src={`/mascot/${toast.mood}.webp`} alt="" width="54" height="54" />
          <span className="grow"><strong>{toast.title}</strong>{toast.body && <small>{toast.body}</small>}</span>
          {toast.action && <button className="link" onClick={() => { toast.onAction(); dismiss(); }}>{toast.action}</button>}
          <button className="icon-btn" aria-label="Dismiss" onClick={dismiss}><Icon name="close" size={14} /></button>
        </div>
      )}
    </div>
  );
}

function useTheme({ theme, compactRows }) {
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111218' : '#f7f8fb');
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);
  useEffect(() => { document.documentElement.toggleAttribute('data-compact', compactRows); }, [compactRows]);
}
