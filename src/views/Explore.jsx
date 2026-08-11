import { useState } from 'react';
import Icon from '../components/Icon';
import { Card, Empty, Modal, Select } from '../components/ui';
import { AREAS } from '../data/areas';
import { FREQUENCIES, templatesForArea } from '../data/taxonomy';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';
import { useAreaColors } from '../lib/theme';

/**
 * EXPLORE — the life-structure dimension of the IA.
 *
 * Active areas first, everything else below in a quieter state. An inactive area
 * is not hidden: seeing what you *could* track is how you discover the product.
 */
export default function Explore() {
  const store = useStore();
  const { go } = useRoute();
  const colors = useAreaColors();
  const [adding, setAdding] = useState(null);

  const active = AREAS.filter((a) => store.areas[a.id]);
  const inactive = AREAS.filter((a) => !store.areas[a.id]);

  const trackerCount = (areaId) => store.liveTrackers.filter((t) => t.areaId === areaId).length;
  const entryCount = (areaId) => {
    const ids = new Set(store.liveTrackers.filter((t) => t.areaId === areaId).map((t) => t.id));
    return store.entries.filter((e) => ids.has(e.trackerId)).length;
  };

  return (
    <>
      {active.length > 0 && (
        <>
          <p className="group-label">Your areas</p>
          <div className="grid">
            {active.map((a) => (
              <button key={a.id} className="area-card col-4" onClick={() => go({ view: 'area', areaId: a.id })}>
                <span className="area-card__icon" style={{ color: colors[a.id] }}><Icon name={a.icon} size={18} /></span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontWeight: 590, fontSize: 14 }}>{a.name}</span>
                    <Icon name="arrow" size={14} />
                  </span>
                  <span className="small muted" style={{ display: 'block', marginTop: 3 }}>
                    {trackerCount(a.id)} trackers · {entryCount(a.id).toLocaleString('en-GB')} entries
                  </span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      <p className="group-label" style={{ marginTop: 8 }}>
        {active.length ? 'Not tracked yet' : 'Choose an area to begin'}
      </p>
      <div className="grid">
        {inactive.map((a) => (
          <button key={a.id} className="area-card area-card--off col-4" onClick={() => setAdding(a)}>
            <span className="area-card__icon"><Icon name={a.icon} size={18} /></span>
            <span style={{ minWidth: 0, flex: 1 }}>
              <span style={{ fontWeight: 570, fontSize: 14 }}>{a.name}</span>
              <span className="small muted" style={{ display: 'block', marginTop: 3 }}>{a.blurb}</span>
            </span>
          </button>
        ))}
      </div>

      {inactive.length === 0 && <Empty>Every area is active. Nothing left to switch on.</Empty>}

      {adding && <AddTrackersDialog area={adding} onClose={() => setAdding(null)} />}
    </>
  );
}

/* --------------------------------------------------- add trackers to an area */

export function AddTrackersDialog({ area, onClose }) {
  const store = useStore();
  const existing = new Set(store.liveTrackers.filter((t) => t.areaId === area.id).map((t) => t.templateId));
  const [picked, setPicked] = useState([]);

  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const save = () => {
    store.addTrackersFromTemplates(picked);
    if (!store.areas[area.id]) store.activateArea(area.id);
    onClose();
  };

  const available = templatesForArea(area.id).filter((t) => !existing.has(t.id));

  return (
    <Modal
      title={`Track something in ${area.name}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn--primary" onClick={save} disabled={!picked.length}>
            <Icon name="check" size={15} /> Add {picked.length || ''} tracker{picked.length === 1 ? '' : 's'}
          </button>
        </>
      }
    >
      <p className="small muted" style={{ marginTop: -8, marginBottom: 12 }}>
        Picking a tracker only means you want to know. Goals are a separate decision, made later if at all.
      </p>
      {available.length ? (
        <div className="stack" style={{ gap: 8 }}>
          {available.map((t) => (
            <button key={t.id} className="choice" aria-pressed={picked.includes(t.id)} onClick={() => toggle(t.id)}>
              <span className="choice__check"><Icon name="check" size={13} /></span>
              <span style={{ minWidth: 0 }}>
                <span style={{ fontWeight: 570, fontSize: 13.5 }}>{t.name}</span>
                <span className="small muted" style={{ display: 'block', marginTop: 2 }}>
                  {t.subArea} · {FREQUENCIES[t.frequency].label.toLowerCase()} · {t.kind}
                </span>
              </span>
            </button>
          ))}
        </div>
      ) : (
        <Empty>You are already tracking everything the catalogue offers here.</Empty>
      )}
    </Modal>
  );
}

/* ---------------------------------------------------------- custom tracker */

/** Anything the catalogue doesn't cover — the same shape, authored by the user. */
export function CustomTrackerDialog({ onClose, areaId }) {
  const store = useStore();
  const [draft, setDraft] = useState({
    name: '', areaId: areaId ?? AREAS[0].id, subArea: 'Custom',
    kind: 'measurement', frequency: 'daily', purpose: 'observe',
    fieldType: 'number', unit: '', required: false,
  });
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));

  const save = () => {
    const field = { key: 'value', label: draft.name || 'Value', type: draft.fieldType, unit: draft.unit || undefined, max: draft.fieldType === 'rating' ? 5 : undefined };
    store.addTracker({
      templateId: null,
      areaId: draft.areaId,
      subArea: draft.subArea || 'Custom',
      name: draft.name || 'Untitled tracker',
      kind: draft.kind,
      frequency: draft.frequency,
      purpose: draft.purpose,
      fields: [field],
      primary: 'value',
      aggregate: AGG_BY_TYPE[draft.fieldType] ?? 'latest',
      source: 'manual',
      required: draft.required,
      daysOfWeek: [],
      archived: false,
      createdAt: store.today,
    });
    onClose();
  };

  return (
    <Modal
      title="Create a tracker"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn--primary" onClick={save} disabled={!draft.name.trim()}>
            <Icon name="check" size={15} /> Create
          </button>
        </>
      }
    >
      <div className="stack">
        <Labelled label="What do you want to track?">
          <input className="input" autoFocus value={draft.name} placeholder="e.g. Guitar practice" onChange={(e) => set('name', e.target.value)} />
        </Labelled>

        <div className="form-grid">
          <Labelled label="Life area">
            <Select value={draft.areaId} onChange={(e) => set('areaId', e.target.value)} options={AREAS.map((a) => ({ value: a.id, label: a.name }))} />
          </Labelled>
          <Labelled label="How is it recorded?">
            <Select value={draft.fieldType} onChange={(e) => set('fieldType', e.target.value)}
              options={[['number', 'A number'], ['duration', 'A duration'], ['rating', 'A rating out of 5'], ['boolean', 'Yes or no'], ['count', 'A count'], ['amount', 'An amount of money'], ['text', 'Some text']].map(([value, label]) => ({ value, label }))} />
          </Labelled>
          <Labelled label="What sort of thing is it?">
            <Select value={draft.kind} onChange={(e) => set('kind', e.target.value)}
              options={[['measurement', 'A measurement — a value I had'], ['activity', 'An activity — something I did'], ['event', 'An event — something that happened'], ['state', 'A state — what is true now']].map(([value, label]) => ({ value, label }))} />
          </Labelled>
          <Labelled label="How often?">
            <Select value={draft.frequency} onChange={(e) => set('frequency', e.target.value)}
              options={Object.entries(FREQUENCIES).map(([k, v]) => ({ value: k, label: v.label }))} />
          </Labelled>
          {draft.fieldType === 'number' && (
            <Labelled label="Unit (optional)">
              <input className="input" value={draft.unit} placeholder="kg, km, pages…" onChange={(e) => set('unit', e.target.value)} />
            </Labelled>
          )}
          <Labelled label="Why are you tracking it?">
            <Select value={draft.purpose} onChange={(e) => set('purpose', e.target.value)}
              options={[['observe', 'Just observe'], ['habit', 'Build a habit'], ['goal', 'Reach a goal'], ['maintain', 'Maintain something'], ['understand', 'Understand a pattern'], ['record', 'Record what happens']].map(([value, label]) => ({ value, label }))} />
          </Labelled>
        </div>

        <label className="switch">
          <input type="checkbox" checked={draft.required} onChange={(e) => set('required', e.target.checked)} />
          <span className="switch__track" />
          <span className="small">Count it on my daily page</span>
        </label>
      </div>
    </Modal>
  );
}

const AGG_BY_TYPE = { number: 'latest', duration: 'sum', rating: 'avg', boolean: 'count', count: 'sum', amount: 'sum', text: 'count' };

const Labelled = ({ label, children }) => (
  <label className="field"><span className="field__label">{label}</span>{children}</label>
);
