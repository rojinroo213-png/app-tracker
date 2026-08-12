import { useState } from 'react';
import Icon from './Icon';
import { Modal } from './ui';
import { useStore } from '../lib/store';

/**
 * While the sample year is loaded, say so everywhere and always offer the way out.
 *
 * Someone who tapped "explore with a sample year" to look around should never have
 * to hunt through settings to find the door back to their own record — the sample
 * data is a demonstration, and a demonstration that traps you is a bad one.
 */
export default function DemoBanner() {
  const store = useStore();
  const [confirming, setConfirming] = useState(false);

  if (!store.demo) return null;

  const start = () => { store.startFresh(); setConfirming(false); };

  return (
    <>
      <div className="banner" role="status">
        <span className="banner__dot" aria-hidden="true" />
        <span className="banner__text">
          <strong>This is a sample year.</strong>{' '}
          <span className="muted">Someone else's invented life, so you can see what a full record looks like.</span>
        </span>
        <button className="btn btn--sm btn--primary" onClick={() => setConfirming(true)}>
          Start my own record
        </button>
      </div>

      {confirming && (
        <Modal
          title="Start your own record"
          onClose={() => setConfirming(false)}
          footer={
            <>
              <button className="btn" onClick={() => setConfirming(false)}>Keep exploring</button>
              <button className="btn btn--primary" onClick={start}>
                <Icon name="check" size={15} /> Clear the sample and set up
              </button>
            </>
          }
        >
          <p className="small" style={{ margin: 0 }}>
            This clears the sample trackers, entries and goals, and takes you back to setup so you can
            choose what <em>you</em> want to track.
          </p>
          <p className="small muted" style={{ marginTop: 10 }}>
            Nothing of yours is lost — none of this data is yours. Your theme, units, currency and week
            start are kept.
          </p>
        </Modal>
      )}
    </>
  );
}
