import { useNow } from '../lib/hooks';
import { isMissed, isSkipped, toggleSkipped } from '../lib/model';
import { useOverlay } from '../lib/overlay';
import { useStore } from '../lib/store';

/** Shown under a task whose time has passed: say it did not happen, or move it. */
export default function FollowUp({ task, date }) {
  const store = useStore();
  const { open, notify } = useOverlay();
  const now = useNow();
  const skipped = isSkipped(task, date);
  if (!skipped && !isMissed(task, date, now)) return null;
  const flip = () => store.save('tasks', toggleSkipped(task, date));
  const skip = () => {
    flip();
    notify('Marked not completed', { mood: 'neutral', action: 'Undo', onAction: () => store.save('tasks', toggleSkipped(toggleSkipped(task, date), date)) });
  };
  return (
    <div className="follow-up">
      {skipped ? <em className="tag missed">Not completed</em> : <button type="button" className="btn small" onClick={skip}>Not completed</button>}
      <button type="button" className="btn small" onClick={() => open('reschedule', { kind: 'tasks', id: task.id, from: date })}>Reschedule</button>
      {skipped && <button type="button" className="link" onClick={flip}>Undo</button>}
    </div>
  );
}
