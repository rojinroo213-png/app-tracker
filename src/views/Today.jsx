import { useMemo, useState } from 'react';
import Icon from '../components/Icon';
import { OTHER, TrackerForm, otherKey } from '../components/TrackerFields';
import { Card, Empty, Modal, StatusBadge } from '../components/ui';
import { AREA_BY_ID } from '../data/areas';
import { FREQUENCIES, allowsMultiple } from '../data/taxonomy';
import { addDays, formatDay, todayISO } from '../lib/dates';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { useAreaColors } from '../lib/theme';
import {
  blankValues, entriesInPeriod, formatValue, periodLabel, summarise, trackerStatus,
} from '../lib/trackers';

/**
 * TODAY — the app's front door.
 *
 * It shows what is *due*, never everything the user has ever chosen to track. The
 * four states (logged / due / optional / not due) are what keep this from becoming
 * a giant checklist, and completion is stated as a count of planned entries rather
 * than a percentage of your life.
 */
export default function Today() {
  const store = useStore();
  const { go } = useRoute();
  const colors = useAreaColors();
  const [date, setDate] = useState(todayISO);
  const [editing, setEditing] = useState(null); // { tracker, entry }
  const [quickOpen, setQuickOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const isToday = date === store.today;

  const rows = useMemo(
    () => store.liveTrackers
      .map((t) => ({
        tracker: t,
        status: trackerStatus(t, store.entries, date),
        entries: entriesInPeriod(t, store.entries, date),
      }))
      .sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.tracker.name.localeCompare(b.tracker.name)),
    [store.liveTrackers, store.entries, date],
  );

  const planned = rows.filter((r) => r.tracker.required && (r.status === 'due' || r.status === 'logged'));
  const plannedDone = planned.filter((r) => r.status === 'logged').length;

  const visible = showAll ? rows : rows.filter((r) => r.status !== 'notDue');
  const byArea = useMemo(() => {
    const map = new Map();
    visible.forEach((r) => {
      const k = r.tracker.areaId;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(r);
    });
    return [...map.entries()];
  }, [visible]);

  const dayEntries = useMemo(
    () => store.entries
      .filter((e) => e.date === date)
      .map((e) => ({ entry: e, tracker: store.trackerById[e.trackerId] }))
      .filter((x) => x.tracker),
    [store.entries, date, store.trackerById],
  );

  const greeting = `${timeGreeting()}${store.profile.name ? `, ${store.profile.name}` : ''}.`;

  if (!store.liveTrackers.length) {
    return (
      <Card title="Nothing to log yet" sub="Trackers are what turn this into your dashboard">
        <Empty>Choose a few things to keep an eye on and they will appear here every day.</Empty>
        <button className="btn btn--primary" style={{ alignSelf: 'flex-start' }} onClick={() => go('explore')}>
          <Icon name="explore" size={15} /> Browse life areas
        </button>
      </Card>
    );
  }

  return (
    <>
      <Card className="daybar">
        <div style={{ minWidth: 170 }}>
          <p className="card__sub" style={{ marginBottom: 4 }}>{isToday ? greeting : 'Looking back at'}</p>
          <p style={{ fontSize: 20, fontWeight: 640, letterSpacing: '-0.02em' }}>
            {isToday ? 'Today' : formatDay(date, true)}
          </p>
          <p className="card__sub">{formatDay(date, true)}</p>
        </div>

        <div className="row" style={{ gap: 6 }}>
          <button className="btn btn--sm" onClick={() => setDate((d) => addDays(d, -1))} aria-label="Previous day">
            <Icon name="chevron" size={14} style={{ transform: 'rotate(180deg)' }} />
          </button>
          <button className="btn btn--sm" onClick={() => setDate((d) => (d < store.today ? addDays(d, 1) : d))} disabled={isToday} aria-label="Next day">
            <Icon name="chevron" size={14} />
          </button>
          {!isToday && <button className="btn btn--sm" onClick={() => setDate(store.today)}>Back to today</button>}
        </div>

        <div className="row" style={{ marginLeft: 'auto', gap: 10 }}>
          {/* Deliberately a count, not a percentage of your life. */}
          <span className="chip">
            {planned.length ? `${plannedDone} of ${planned.length} planned entries logged` : 'Nothing planned today'}
          </span>
          <button className="btn btn--primary" onClick={() => setQuickOpen(true)}>
            <Icon name="plus" size={15} /> Add anything
          </button>
        </div>
      </Card>

      {planned.length > 0 && plannedDone < planned.length && (
        <p className="small muted" style={{ margin: '-8px 0 0' }}>
          Skipping a day is not a failure — a gap in the record is just a gap in the record.
        </p>
      )}

      <div className="grid">
        {byArea.map(([areaId, list]) => {
          const area = AREA_BY_ID[areaId];
          return (
            <Card
              key={areaId}
              className="col-6"
              title={area?.name ?? areaId}
              tools={
                <button className="btn btn--ghost btn--sm" onClick={() => go({ view: 'area', areaId })} aria-label={`Open ${area?.name}`}>
                  <Icon name="arrow" size={14} />
                </button>
              }
            >
              <div>
                {list.map(({ tracker, status, entries }) => (
                  <div className="tracker-row" key={tracker.id}>
                    <span className={`dot-status dot-status--${status}`} title={STATUS_TEXT[status]} />
                    <button
                      className="tracker-row__main"
                      style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', textAlign: 'left' }}
                      onClick={() => go({ view: 'tracker', trackerId: tracker.id })}
                    >
                      <span className="tracker-row__name">{tracker.name}</span>
                      <span className="tracker-row__meta">
                        {status === 'logged'
                          ? entries.map((e) => summarise(tracker, e)).join(' + ')
                          : `${STATUS_TEXT[status]} · ${FREQUENCIES[tracker.frequency].label.toLowerCase()}`}
                      </span>
                    </button>
                    <div className="tracker-row__actions">
                      <button
                        className={`btn btn--sm${status === 'logged' ? '' : ' btn--primary'}`}
                        onClick={() => setEditing({ tracker, entry: allowsMultiple(tracker.frequency) ? null : entries[0] ?? null })}
                      >
                        {status === 'logged' ? (allowsMultiple(tracker.frequency) ? 'Add' : 'Edit') : 'Log'}
                      </button>
                    </div>
                  </div>
                ))}
                {!list.length && <Empty>Nothing due here today.</Empty>}
              </div>
            </Card>
          );
        })}
      </div>

      <div className="row">
        <button className="btn" onClick={() => setShowAll((s) => !s)}>
          {showAll ? 'Hide what is not due' : `Show everything (${rows.filter((r) => r.status === 'notDue').length} not due today)`}
        </button>
      </div>

      <div className="grid">
        <Card className="col-12" title="Today's timeline" sub="What this day holds, in the order it was logged">
          {dayEntries.length ? (
            <ul className="timeline">
              {dayEntries.map(({ entry, tracker }) => (
                <li className="timeline__item" key={entry.id}>
                  <span className="timeline__rail">
                    <span className="timeline__node" style={{ background: colors[tracker.areaId] ?? 'var(--text-muted)' }} />
                    <span className="timeline__line" />
                  </span>
                  <span className="timeline__body">
                    <span className="row" style={{ gap: 8, justifyContent: 'space-between' }}>
                      <span style={{ fontSize: 13.5, fontWeight: 560 }}>{tracker.name}</span>
                      <span className="small muted">{AREA_BY_ID[tracker.areaId]?.name}</span>
                    </span>
                    <span className="small muted" style={{ display: 'block', marginTop: 1 }}>{summarise(tracker, entry)}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nothing logged on this day yet.</Empty>
          )}
        </Card>
      </div>

      {editing && (
        <LogDialog
          tracker={editing.tracker}
          entry={editing.entry}
          date={date}
          onClose={() => setEditing(null)}
        />
      )}
      {quickOpen && <QuickAdd date={date} onClose={() => setQuickOpen(false)} />}
    </>
  );
}

const ORDER = { due: 0, optional: 1, logged: 2, notDue: 3 };
const STATUS_TEXT = {
  logged: 'Logged',
  due: 'Planned for today',
  optional: 'Optional',
  notDue: 'Not due today',
};

const timeGreeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

/* ------------------------------------------------------------- log dialog */

export function LogDialog({ tracker, entry, date, onClose }) {
  const store = useStore();
  const [values, setValues] = useState(() => entry?.values ?? blankValues(tracker, lastValues(store, tracker)));
  const [when, setWhen] = useState(entry?.date ?? date);
  const [justSaved, setJustSaved] = useState(false);

  const multiple = allowsMultiple(tracker.frequency);
  /** Absence is only meaningful for things you *do*; a weight has no "nothing". */
  const canLogNothing = !entry && (tracker.kind === 'activity' || tracker.kind === 'event');

  /**
   * Resolve any "Other" choice into the text that was typed, and remember that text
   * as a real option on the tracker — so the next time it is in the list.
   */
  const commit = () => {
    const clean = { ...values };
    tracker.fields.forEach((f) => {
      if (f.type !== 'category' || !f.allowOther) return;
      const typed = String(clean[otherKey(f.key)] ?? '').trim();
      delete clean[otherKey(f.key)];
      if (clean[f.key] === OTHER && typed) {
        clean[f.key] = typed;
        if (!f.options.includes(typed)) {
          store.updateTracker(tracker.id, {
            fields: tracker.fields.map((x) => (x.key === f.key
              ? { ...x, options: [...x.options.filter((o) => o !== OTHER), typed, OTHER] }
              : x)),
          });
        }
      } else if (clean[f.key] === OTHER) {
        clean[f.key] = '';
      }
    });
    return clean;
  };

  const save = ({ another = false } = {}) => {
    store.logEntry(tracker.id, when, commit(), entry?.id);
    if (another) {
      setValues(blankValues(tracker));
      setJustSaved(true);
    } else onClose();
  };

  const nothing = () => { store.logNothing(tracker.id, when); onClose(); };

  const remove = () => {
    if (entry) store.deleteEntry(entry.id);
    else store.clearPeriod(tracker.id, when);
    onClose();
  };

  return (
    <Modal
      title={`${entry ? 'Edit' : 'Log'} ${tracker.name}`}
      onClose={onClose}
      footer={
        <>
          {entry && (
            <button className="btn btn--danger" onClick={remove} style={{ marginRight: 'auto' }}>
              <Icon name="trash" size={14} /> Delete
            </button>
          )}
          <button className="btn" onClick={onClose}>{justSaved ? 'Done' : 'Cancel'}</button>
          {multiple && !entry && (
            <button className="btn" onClick={() => save({ another: true })}>
              <Icon name="plus" size={14} /> Save & add another
            </button>
          )}
          <button className="btn btn--primary" onClick={() => save()}><Icon name="check" size={15} /> Save</button>
        </>
      }
    >
      <p className="small muted" style={{ marginTop: -8, marginBottom: 12 }}>
        {tracker.subArea} · {FREQUENCIES[tracker.frequency].label} · recorded for {periodLabel(tracker.frequency, when)}
        {multiple && ' · you can log this more than once a day'}
      </p>

      {justSaved && (
        <p className="small status--good" style={{ marginTop: -6, marginBottom: 12 }}>
          ● Saved. The form is cleared for the next one.
        </p>
      )}

      <TrackerForm tracker={tracker} values={values} date={when} onDateChange={setWhen}
        onChange={(k, v) => setValues((s) => ({ ...s, [k]: v }))} />

      {canLogNothing && (
        <div className="nothing-row">
          <div>
            <p className="small" style={{ fontWeight: 560 }}>Didn't happen today?</p>
            <p className="small muted" style={{ margin: 0 }}>
              Recording that is better than leaving a blank — a rest day is data, a gap is not.
            </p>
          </div>
          <button className="btn btn--sm" onClick={nothing}>
            <Icon name="skip" size={14} /> Nothing today
          </button>
        </div>
      )}
    </Modal>
  );
}

const lastValues = (store, tracker) => {
  const mine = store.entries.filter((e) => e.trackerId === tracker.id);
  return mine.length ? mine[mine.length - 1].values : null;
};

/* -------------------------------------------------------------- quick add */

/** One universal "+ Add" that reaches any tracker without navigating a hierarchy. */
export function QuickAdd({ date, onClose }) {
  const store = useStore();
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState(null);

  const matches = store.liveTrackers.filter((t) =>
    `${t.name} ${t.subArea} ${AREA_BY_ID[t.areaId]?.name ?? ''}`.toLowerCase().includes(query.toLowerCase()),
  );

  if (chosen) return <LogDialog tracker={chosen} entry={null} date={date} onClose={onClose} />;

  return (
    <Modal title="Add anything" onClose={onClose} footer={<button className="btn" onClick={onClose}>Cancel</button>}>
      <input
        className="input"
        autoFocus
        placeholder="Search your trackers — weight, run, expense…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search trackers"
      />
      <div className="scroll-y" style={{ marginTop: 12 }}>
        {matches.map((t) => (
          <button key={t.id} className="tracker-row" style={{ width: '100%', background: 'none', border: 0, borderBottom: '1px solid var(--border)', cursor: 'pointer' }} onClick={() => setChosen(t)}>
            <Icon name={AREA_BY_ID[t.areaId]?.icon ?? 'state'} size={16} />
            <span className="tracker-row__main">
              <span className="tracker-row__name">{t.name}</span>
              <span className="tracker-row__meta">{AREA_BY_ID[t.areaId]?.name} · {t.subArea}</span>
            </span>
            <Icon name="arrow" size={14} />
          </button>
        ))}
        {!matches.length && <Empty>No tracker matches that. You can add new ones from Explore.</Empty>}
      </div>
    </Modal>
  );
}

export { formatValue };
