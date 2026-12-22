import Icon from '../components/Icon';
import { Empty, Page, Row, Section } from '../components/ui';
import { useConnections } from '../lib/hooks';
import { notices } from '../lib/model';
import { useOverlay } from '../lib/overlay';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';

export default function Notifications() {
  const store = useStore();
  const { go } = useRoute();
  const { notify } = useOverlay();
  const mail = useConnections().gmail;
  const n = notices(store, store.today);
  const starred = (mail?.items ?? []).filter((m) => !store.tasks.some((t) => t.mailId === m.id));

  const toTask = (m) => {
    store.save('tasks', { title: m.subject, notes: `From ${m.from}`, mailId: m.id, date: '', time: '', duration: 30, priority: 0, repeat: 'none', cat: 'work', subtasks: [] });
    notify('Added to your inbox', { body: m.subject });
  };
  const group = (title, items) => items.length > 0 && (
    <Section title={title}>
      <div className="card flush list">
        {items.map((i) => (
          <Row key={i.key ?? i.id} cat={i.kind === 'project' ? 'sport' : i.ref.cat || 'work'} icon={i.kind === 'project' ? 'folder' : i.kind === 'event' ? 'calendar' : 'check'}
            title={i.title} sub={i.sub} onClick={() => go(i.kind, { id: i.id })} />
        ))}
      </div>
    </Section>
  );

  return (
    <Page tint="pink" back="home" title="Notifications" wide>
      {!n.missed.length && !n.upcoming.length && !n.reminders.length && !starred.length && (
        <Empty mood="happy" tint="pink" title="All quiet" body="Reminders and deadlines will appear here once you add some." />
      )}
      {group('Missed', n.missed)}
      {group('Reminders', n.reminders)}
      {group('Coming up', n.upcoming)}
      {starred.length > 0 && (
        <Section title="Starred in Gmail">
          <div className="card flush list">
            {starred.map((m) => (
              <Row key={m.id} cat="work" icon="flag" title={m.subject} sub={`${m.from} · tap to make a task`} trailing={<Icon name="plus" />} onClick={() => toTask(m)} />
            ))}
          </div>
        </Section>
      )}
      <button className="btn block" onClick={() => go('settings', { section: 'notifications' })}>Notification settings</button>
    </Page>
  );
}
