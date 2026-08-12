import { useCallback, useEffect, useMemo, useState } from 'react';
import AreaArt from '../components/AreaArt';
import DayPicker from '../components/DayPicker';
import Icon from '../components/Icon';
import { OTHER, TrackerForm, otherKey } from '../components/TrackerFields';
import { Card, Empty, Modal, StatusBadge } from '../components/ui';
import { AREA_BY_ID } from '../data/areas';
import { FREQUENCIES, allowsMultiple } from '../data/taxonomy';
import { addDays, formatDay, todayISO } from '../lib/dates';
import { dailyTotals } from '../lib/stats';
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
  const [clearing, setClearing] = useState(false);
  const [picking, setPicking] = useState(false);
  /** Explicit open/closed choices; anything absent falls back to the rule below. */
  const [folds, setFolds] = useState({});
  const [showAll, setShowAll] = useState(store.profile.showNotDue ?? false);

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

  const loggedToday = dayEntries.length;
  const greeting = `${timeGreeting()}${store.profile.name ? `, ${store.profile.name}` : ''}.`;

  /**
   * Open when there is still something to log there, closed when there isn't —
   * so the page shortens as you work through it rather than staying a wall.
   * An explicit tap always wins, and those choices reset when the day changes.
   */
  const isOpen = useCallback(
    (areaId, list) => folds[areaId] ?? list.some((r) => r.status === 'due'),
    [folds],
  );

  useEffect(() => { setFolds({}); }, [date]);

  /* ---- back-filling: where the record is thin ---- */

  const density = useMemo(() => dailyTotals(store.entries), [store.entries]);

  /**
   * What a past day is missing.
   *
   * A tracker only counts from the day it was created, or every day before you
   * started would be reported as a day you failed to track. And a day is only
   * flagged when the gap is *substantial* — nothing at all, or half of what you
   * planned. With seven daily trackers almost every day misses something, and a
   * list of thirteen near-complete days is noise rather than a nudge.
   */
  const gapFor = useCallback((day) => {
    if (day > store.today) return { planned: 0, missing: 0, substantial: false };
    const relevant = store.liveTrackers.filter((t) => t.required && (!t.createdAt || day >= t.createdAt));
    const missing = relevant.filter((t) => trackerStatus(t, store.entries, day) === 'due').length;
    const logged = density[day] ?? 0;
    return {
      planned: relevant.length,
      missing,
      logged,
      substantial: missing > 0 && (logged === 0 || missing / Math.max(1, relevant.length) >= 0.5),
    };
  }, [store.liveTrackers, store.entries, store.today, density]);

  /** Only the substantial gaps get a mark on the calendar. */
  const missedFor = useCallback((day) => (gapFor(day).substantial ? gapFor(day).missing : 0), [gapFor]);

  /** The last fortnight's real gaps, emptiest first. */
  const gaps = useMemo(() => {
    const out = [];
    for (let i = 1; i <= 14; i += 1) {
      const day = addDays(store.today, -i);
      const g = gapFor(day);
      if (g.substantial) out.push({ day, ...g });
    }
    return out.sort((a, b) => a.logged - b.logged);
  }, [store.today, gapFor]);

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
          <button className="daybar__date" onClick={() => setPicking(true)} aria-label="Choose a day from the calendar">
            <Icon name="calendar" size={15} />
            {formatDay(date)}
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
          {loggedToday > 0 && (
            <button className="btn btn--danger" onClick={() => setClearing(true)} title="Remove everything logged on this day">
              <Icon name="trash" size={14} /> Clear this day
            </button>
          )}
          <button className="btn btn--primary" onClick={() => setQuickOpen(true)}>
            <Icon name="plus" size={15} /> Add anything
          </button>
        </div>
      </Card>

      {clearing && (
        <Modal
          title={`Clear ${isToday ? 'today' : formatDay(date, true)}?`}
          onClose={() => setClearing(false)}
          footer={
            <>
              <button className="btn" onClick={() => setClearing(false)}>Keep it</button>
              <button
                className="btn btn--danger"
                onClick={() => { store.clearDay(date); setClearing(false); }}
              >
                <Icon name="trash" size={15} /> Remove {loggedToday} {loggedToday === 1 ? 'entry' : 'entries'}
              </button>
            </>
          }
        >
          <p className="small" style={{ margin: 0 }}>
            This removes everything logged on {formatDay(date, true)} — {loggedToday}{' '}
            {loggedToday === 1 ? 'entry' : 'entries'} across{' '}
            {new Set(dayEntries.map((d) => d.tracker.areaId)).size} area
            {new Set(dayEntries.map((d) => d.tracker.areaId)).size === 1 ? '' : 's'}.
          </p>
          <ul className="small muted" style={{ margin: '10px 0 0', paddingLeft: 18 }}>
            {dayEntries.slice(0, 6).map(({ entry, tracker }) => (
              <li key={entry.id}>{tracker.name} — {summarise(tracker, entry)}</li>
            ))}
            {dayEntries.length > 6 && <li>and {dayEntries.length - 6} more</li>}
          </ul>
          <p className="small muted" style={{ marginTop: 10 }}>
            Other days are untouched. If you only got one thing wrong, editing that single entry is
            usually the smaller fix.
          </p>
        </Modal>
      )}

      {planned.length > 0 && plannedDone < planned.length && isToday && (
        <p className="small muted" style={{ margin: '-8px 0 0' }}>
          Skipping a day is not a failure — a gap in the record is just a gap in the record.
        </p>
      )}

      {/* Forgotten days are offered rather than hunted for. Only shown while looking
          at today, so it doesn't nag you while you are already back-filling. */}
      {isToday && gaps.length > 0 && (
        <Card
          title="Days worth filling in"
          sub={`${gaps.length} of the last 14 days ${gaps.length === 1 ? 'is' : 'are'} largely empty`}
          tools={<button className="btn btn--sm" onClick={() => setPicking(true)}><Icon name="calendar" size={14} /> Open calendar</button>}
        >
          <div>
            {gaps.slice(0, 5).map(({ day, missing, logged, planned }) => (
              <div className="tracker-row" key={day}>
                <span className="cal__gap" />
                <button className="tracker-row__main link-plain" onClick={() => setDate(day)}>
                  <span className="tracker-row__name">{formatDay(day, true)}</span>
                  <span className="tracker-row__meta">
                    {logged ? `${logged} logged · ` : 'Nothing logged · '}
                    {missing} of {planned} planned missing
                  </span>
                </button>
                <button className="btn btn--sm" onClick={() => setDate(day)}>Fill in</button>
              </div>
            ))}
          </div>
          {gaps.length > 5 && (
            <p className="small muted" style={{ margin: 0 }}>
              and {gaps.length - 5} more — the calendar shows the whole picture.
            </p>
          )}
          <p className="small muted" style={{ margin: 0 }}>
            Only days that are mostly empty appear here — missing one thing out of seven is not worth
            chasing. Filling a day in later is worth doing while you still remember it; leaving it blank
            is also a perfectly honest record.
          </p>
        </Card>
      )}

      <div className="row">
        <button className="btn btn--sm" onClick={() => setFolds(Object.fromEntries(byArea.map(([id]) => [id, true])))}>
          Expand all
        </button>
        <button className="btn btn--sm" onClick={() => setFolds(Object.fromEntries(byArea.map(([id]) => [id, false])))}>
          Collapse all
        </button>
        <button className="btn btn--sm" style={{ marginLeft: 'auto' }} onClick={() => setShowAll((s) => !s)}>
          {showAll ? 'Hide what is not due' : `Show everything (${rows.filter((r) => r.status === 'notDue').length} not due)`}
        </button>
      </div>

      <div className="grid">
        {byArea.map(([areaId, list]) => (
          <AreaFold
            key={areaId}
            areaId={areaId}
            list={list}
            color={colors[areaId]}
            open={isOpen(areaId, list)}
            onToggle={() => setFolds((f) => ({ ...f, [areaId]: !isOpen(areaId, list) }))}
            onOpenArea={() => go({ view: 'area', areaId })}
            onOpenTracker={(id) => go({ view: 'tracker', trackerId: id })}
            onLog={(tracker, entries) => setEditing({ tracker, entry: allowsMultiple(tracker.frequency) ? null : entries[0] ?? null })}
          />
        ))}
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
      {picking && (
        <DayPicker
          value={date}
          today={store.today}
          density={density}
          missedFor={missedFor}
          onPick={setDate}
          onClose={() => setPicking(false)}
        />
      )}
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

/**
 * One life area, folded shut once there is nothing left to do in it.
 *
 * Seven areas fully expanded is a wall of rows, and most of them are usually
 * finished. Closed is therefore the resting state for a done area — but the header
 * still has to answer "is there anything for me here?", so it carries a pip per
 * tracker and a count. You should never have to open a card to find out it was empty.
 */
function AreaFold({ areaId, list, color, open, onToggle, onOpenArea, onOpenTracker, onLog }) {
  const area = AREA_BY_ID[areaId];
  const outstanding = list.filter((r) => r.status === 'due').length;
  const done = list.filter((r) => r.status === 'logged').length;

  return (
    <section className="card fold col-6">
      <button className="fold__head" onClick={onToggle} aria-expanded={open}>
        <AreaArt areaId={areaId} color={color} size={36} />
        <span className="fold__main">
          <span className="fold__title">{area?.name ?? areaId}</span>
          <span className="fold__meta">
            {outstanding > 0
              ? `${outstanding} still to log`
              : done === list.length ? 'All done' : `${done} of ${list.length} logged`}
          </span>
        </span>

        {outstanding > 0 && <span className="fold__badge">{outstanding}</span>}
        <span className="fold__pips" aria-hidden="true">
          {list.slice(0, 6).map((r) => (
            <span key={r.tracker.id} className={`fold__pip fold__pip--${r.status}`} />
          ))}
        </span>
        <span className="fold__count">{done}/{list.length}</span>
        <Icon name="chevron" size={15} className="fold__chev" />
      </button>

      {open && (
        <div className="fold__body">
          <div>
            {list.map(({ tracker, status, entries }) => (
              <div className="tracker-row" key={tracker.id}>
                <span className={`dot-status dot-status--${status}`} title={STATUS_TEXT[status]} />
                <button className="tracker-row__main link-plain" onClick={() => onOpenTracker(tracker.id)}>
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
                    onClick={() => onLog(tracker, entries)}
                  >
                    {status === 'logged' ? (allowsMultiple(tracker.frequency) ? 'Add' : 'Edit') : 'Log'}
                  </button>
                </div>
              </div>
            ))}
            {!list.length && <Empty>Nothing due here today.</Empty>}
          </div>

          <button className="btn btn--sm" style={{ marginTop: 10 }} onClick={onOpenArea}>
            <Icon name="arrow" size={14} /> Open {area?.name}
          </button>
        </div>
      )}
    </section>
  );
}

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
