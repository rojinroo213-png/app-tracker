import { useId, useState } from 'react';
import Icon from './Icon';
import { Field } from './ui';
import { fmtDur, sleepMinutes } from '../data/categories';

const clean = (v) => v.replace(',', '.').replace(/[^\d.]/g, '');

export const Text = ({ label, value, onChange, half, ...rest }) => (
  <Field label={label} half={half}><input value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} /></Field>
);

/** A password box with a button to show or hide what was typed. */
export function Password({ label, value, onChange, ...rest }) {
  const [shown, setShown] = useState(false);
  const id = useId();
  return (
    <div className="field">
      <span><label htmlFor={id}>{label}</label></span>
      <div className="input-unit input-eye">
        <input id={id} type={shown ? 'text' : 'password'} value={value ?? ''} onChange={(e) => onChange(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} {...rest} />
        <button type="button" aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} onClick={() => setShown(!shown)}>
          <Icon name={shown ? 'eyeOff' : 'eye'} size={20} />
        </button>
      </div>
    </div>
  );
}

export const Area = ({ label, value, onChange, ...rest }) => (
  <Field label={label}><textarea rows={3} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} /></Field>
);

export const Num = ({ label, value, onChange, unit, half, prefix }) => (
  <Field label={label} half={half}>
    <span className="input-unit">
      {prefix && <i>{prefix}</i>}
      <input inputMode="decimal" value={value ?? ''} onChange={(e) => onChange(clean(e.target.value))} placeholder="0" />
      {unit && <i>{unit}</i>}
    </span>
  </Field>
);

export const Select = ({ label, value, onChange, options, half }) => (
  <Field label={label} half={half}>
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
      {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
  </Field>
);

/** A row of choices. Tapping the chosen one again clears it, unless it is required. */
export const Pick = ({ label, options, value, onChange, required }) => (
  <div className="field">
    {label && <span>{label}</span>}
    <div className="chips wrap" role="group" aria-label={label}>
      {options.map((o) => {
        const [id, name] = Array.isArray(o) ? o : [o, o];
        return (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(value === id && !required ? '' : id)}>{name}</button>
        );
      })}
    </div>
  </div>
);

function Duration({ label, value, onChange }) {
  const total = Number(value) || 0;
  const set = (h, m) => onChange((Number(h) || 0) * 60 + (Number(m) || 0) || '');
  return (
    <div className="field">
      <span>{label}</span>
      <div className="pair">
        <Num value={total ? Math.floor(total / 60) || '' : ''} onChange={(h) => set(h, total % 60)} unit="h" />
        <Num value={total ? total % 60 || '' : ''} onChange={(m) => set(Math.floor(total / 60), m)} unit="min" />
      </div>
    </div>
  );
}

/** Weight as whole kilograms plus grams — 57 kg 700 g. */
function Weight({ label, value, onChange, profile }) {
  if (profile.weightUnit === 'lb') {
    const lb = value ? Math.round(value * 2.20462 * 10) / 10 : '';
    return <Num label={label} unit="lb" value={lb} onChange={(v) => onChange(v ? Number(v) / 2.20462 : '')} />;
  }
  const grams = Math.round((Number(value) || 0) * 1000);
  const kg = Math.floor(grams / 1000);
  const g = grams % 1000;
  const set = (a, b) => onChange(((Number(a) || 0) * 1000 + Math.min(999, Number(b) || 0)) / 1000 || '');
  return (
    <div className="field">
      <span>{label}</span>
      <div className="pair">
        <Num value={kg || ''} onChange={(v) => set(v, g)} unit="kg" />
        <Num value={g || ''} onChange={(v) => set(kg, v)} unit="g" />
      </div>
    </div>
  );
}

function Rating({ label, anchors, value, onChange }) {
  return (
    <div className="field">
      <span>{label}</span>
      <div className="rating" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-pressed={Number(value) === n} onClick={() => onChange(Number(value) === n ? '' : n)}>{n}</button>
        ))}
      </div>
      <div className="anchors"><small>1 · {anchors[0]}</small><small>5 · {anchors[1]}</small></div>
    </div>
  );
}

/** Renders one category's questions. */
export function LogFields({ category, data, set, profile }) {
  return (
    <div className="form-grid">
      {category.fields.filter((f) => !f.show || f.show(data)).map((f) => {
        const value = data[f.key];
        const change = (v) => set(f.key, v);
        if (f.type === 'chips') return <Pick key={f.key} label={f.label} options={f.options} value={value} onChange={change} required={f.required} />;
        if (f.type === 'rating') return <Rating key={f.key} label={f.label} anchors={f.anchors} value={value} onChange={change} />;
        if (f.type === 'duration') return <Duration key={f.key} label={f.label} value={value} onChange={change} />;
        if (f.type === 'weight') return <Weight key={f.key} label={f.label} value={value} onChange={change} profile={profile} />;
        if (f.type === 'number') return <Num key={f.key} label={f.label} unit={f.unit} value={value} onChange={change} half={f.half} />;
        if (f.type === 'money') return <Num key={f.key} label={f.label} prefix={profile.currency} value={value} onChange={change} />;
        if (f.type === 'time') return <Text key={f.key} label={f.label} type="time" value={value} onChange={change} half={f.half} />;
        return <Text key={f.key} label={f.label} value={value} onChange={change} placeholder={f.placeholder} />;
      })}
      {category.id === 'sleep' && sleepMinutes(data) > 0 && (
        <p className="computed"><Icon name="moon" size={16} /> Time asleep <strong>{fmtDur(sleepMinutes(data))}</strong></p>
      )}
    </div>
  );
}
