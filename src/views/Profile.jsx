import Icon from '../components/Icon';
import { Page, Summary } from '../components/ui';
import { goalStatus, streak } from '../lib/model';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';

const LINKS = [
  ['goals', 'target', 'Goals', 'books'], ['projects', 'folder', 'Projects and areas', 'sport'], ['tasks', 'check', 'Tasks', 'work'],
  ['habits', 'repeat', 'Habits', 'home'], ['planning', 'clock', 'Planning', 'social'], ['calendar', 'calendar', 'Calendar', 'health'], ['notifications', 'bell', 'Notifications', 'food'],
  ['settings', 'settings', 'Settings', 'finance'],
];

export default function Profile() {
  const { profile, logs, goals, today } = useStore();
  const { go } = useRoute();
  return (
    <Page tint="lilac">
      <div className="profile-head">
        <img className="avatar" src={profile.photo || '/mascot/happy.webp'} alt="" width="120" height="120" />
        <h1>{profile.name || 'Hello there'}</h1>
        <button className="btn small" onClick={() => go('settings', { section: 'profile' })}>Edit profile</button>
      </div>
      <Summary items={[
        [streak(logs, today), 'Day streak', null, 'peach'],
        [logs.length, 'Entries', null, 'mint'],
        [goals.filter((g) => !goalStatus(g, logs, today).done).length, 'Active goals', null, 'lilac'],
      ]} />
      <div className="card flush list">
        {LINKS.map(([view, icon, label, cat]) => (
          <button key={view} className="list-row" onClick={() => go(view)}>
            <span className="cat-icon" style={{ '--c-soft': `var(--cat-${cat}-soft)`, '--c-deep': `var(--cat-${cat}-deep)` }}><Icon name={icon} size={17} /></span>
            <span className="grow"><strong>{label}</strong></span>
            <Icon name="chevron" size={16} className="muted" />
          </button>
        ))}
      </div>
    </Page>
  );
}
