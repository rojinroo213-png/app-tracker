import Icon from './Icon';
import { DateInput, Field, NumberInput, Select, TextInput } from './ui';
import { currencySymbol } from '../lib/format';

/**
 * One renderer for every field type in the taxonomy, used by every logging surface
 * — Today, Quick add, tracker detail, onboarding's first log. A tracker's shape is
 * data, so adding a field type here makes it work everywhere at once.
 */

export const OTHER = 'Other';
/** Where the free text for an "Other" choice is held while the form is open. */
export const otherKey = (key) => `${key}__other`;

export function FieldInput({ field, value, onChange, values, onOther, autoFocus }) {
  const common = { autoFocus, 'aria-label': field.label };

  switch (field.type) {
    case 'boolean':
      return (
        <label className="switch" style={{ height: 36 }}>
          <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
          <span className="switch__track" />
          <span className="small muted">{value ? 'Yes' : 'No'}</span>
        </label>
      );

    case 'rating':
      return <RatingInput field={field} value={Number(value) || 0} onChange={onChange} />;

    case 'category':
      return (
        <CategoryInput
          field={field}
          value={value ?? ''}
          otherText={values?.[otherKey(field.key)] ?? ''}
          onChange={onChange}
          onOther={(text) => onOther?.(otherKey(field.key), text)}
        />
      );

    case 'text':
      return <TextInput value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...common} />;

    case 'time':
      return <input className="input" type="time" value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...common} />;

    case 'amount':
      return (
        <div className="input-prefix">
          <span aria-hidden="true">{currencySymbol()}</span>
          <NumberInput value={value ?? ''} min={0} step={0.01} onChange={(e) => onChange(e.target.value)} {...common} />
        </div>
      );

    case 'duration':
      return <SplitInput value={value} onChange={onChange} label={field.label} big="h" small="m" perBig={60} smallMax={59} smallStep={5} />;

    // Stored as decimal hours so a 7.5 average still means seven and a half.
    case 'hoursMinutes':
      return <SplitInput value={value} onChange={onChange} label={field.label} big="h" small="m" perBig={1} smallMax={59} smallStep={5} smallPerBig={60} />;

    // Stored as decimal kilograms — 57 kg 700 g is 57.7.
    case 'mass':
      return <SplitInput value={value} onChange={onChange} label={field.label} big="kg" small="g" perBig={1} smallMax={999} smallStep={50} smallPerBig={1000} />;

    case 'count':
      return <NumberInput value={value ?? ''} min={0} step={1} onChange={(e) => onChange(e.target.value)} {...common} />;

    case 'distance':
      return (
        <div className="input-suffix">
          <NumberInput value={value ?? ''} min={0} step={0.1} onChange={(e) => onChange(e.target.value)} {...common} />
          <span aria-hidden="true">km</span>
        </div>
      );

    case 'number':
    default:
      return field.unit ? (
        <div className="input-suffix">
          <NumberInput value={value ?? ''} min={field.min} max={field.max} step={field.step ?? 1} onChange={(e) => onChange(e.target.value)} {...common} />
          <span aria-hidden="true">{field.unit}</span>
        </div>
      ) : (
        <NumberInput value={value ?? ''} min={field.min} max={field.max} step={field.step ?? 1} onChange={(e) => onChange(e.target.value)} {...common} />
      );
  }
}

/**
 * Ratings are taps, and every point is named.
 *
 * A bare "4 / 5" does not say what was judged or which end is good. The question sits
 * above the scale, the ends are labelled, and the chosen point states itself — so the
 * number still means something when you read it back in December.
 */
function RatingInput({ field, value, onChange }) {
  const max = field.max ?? 5;
  const anchors = field.anchors ?? [];
  const wide = max > 5;
  return (
    <div className="rating">
      {field.question && <p className="rating__question">{field.question}</p>}
      <div className="rating-input" role="radiogroup" aria-label={field.question || field.label}>
        {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={anchors[n - 1] ? `${n} — ${anchors[n - 1]}` : `${n} of ${max}`}
            title={anchors[n - 1]}
            className={`rating-input__dot${value >= n ? ' is-on' : ''}${wide ? ' is-narrow' : ''}`}
            onClick={() => onChange(value === n ? 0 : n)}
          >
            {wide ? n : ''}
          </button>
        ))}
      </div>
      {/* No anchors means no end labels. "low"/"high" would be a placeholder
          pretending to be a definition, which is what made the scale meaningless. */}
      <div className="rating__legend">
        <span className="muted">{anchors[0] ?? ''}</span>
        <span className="rating__chosen">
          {value ? (anchors[value - 1] ? `${value} — ${anchors[value - 1]}` : `${value} of ${max}`) : 'Not answered'}
        </span>
        <span className="muted">{anchors[max - 1] ?? ''}</span>
      </div>
    </div>
  );
}

/** A list plus a way out of it: choosing "Other" opens a box to say what it was. */
function CategoryInput({ field, value, otherText, onChange, onOther }) {
  const options = field.options ?? [];
  const known = options.includes(value);
  const showOther = field.allowOther && (value === OTHER || (!known && value !== ''));

  return (
    <div className="stack" style={{ gap: 6 }}>
      <Select
        value={known ? value : field.allowOther ? OTHER : value}
        options={[...options.filter((o) => o !== OTHER).map((o) => ({ value: o, label: o })),
          ...(field.allowOther ? [{ value: OTHER, label: 'Other…' }] : [])]}
        onChange={(e) => onChange(e.target.value)}
        aria-label={field.label}
      />
      {showOther && (
        <input
          className="input"
          placeholder={`What kind of ${field.label.toLowerCase()}?`}
          aria-label={`Other ${field.label.toLowerCase()}`}
          value={known ? otherText : value === OTHER ? otherText : value}
          onChange={(e) => onOther(e.target.value)}
        />
      )}
    </div>
  );
}

/**
 * Two boxes for one number: hours and minutes, kilograms and grams.
 * `perBig` is what one whole unit of the stored value is worth in "big" units, and
 * `smallPerBig` how many "small" units make one "big" one.
 */
function SplitInput({ value, onChange, label, big, small, perBig, smallMax, smallStep, smallPerBig = 60 }) {
  const stored = Number(value) || 0;
  const inBig = perBig === 60 ? stored / 60 : stored;      // duration stores minutes
  const wholeBig = Math.floor(inBig);
  const smallPart = Math.round((inBig - wholeBig) * smallPerBig);

  const set = (b, s) => {
    const total = (Number(b) || 0) + (Number(s) || 0) / smallPerBig;
    onChange(value === '' && !b && !s ? '' : perBig === 60 ? Math.round(total * 60) : Math.round(total * smallPerBig) / smallPerBig);
  };

  return (
    <div className="duration-input">
      <div className="input-suffix">
        <NumberInput value={value === '' ? '' : wholeBig || (smallPart ? 0 : '')} min={0} step={1}
          aria-label={`${label} — ${big}`} onChange={(e) => set(e.target.value, smallPart)} />
        <span aria-hidden="true">{big}</span>
      </div>
      <div className="input-suffix">
        <NumberInput value={value === '' ? '' : smallPart || (wholeBig ? 0 : '')} min={0} max={smallMax} step={smallStep}
          aria-label={`${label} — ${small}`} onChange={(e) => set(wholeBig, e.target.value)} />
        <span aria-hidden="true">{small}</span>
      </div>
    </div>
  );
}

/** The whole form for one tracker. */
export function TrackerForm({ tracker, values, onChange, date, onDateChange, compact = false }) {
  return (
    <div className={compact ? 'form-grid form-grid--tight' : 'form-grid'}>
      {onDateChange && (
        <Field label="Date">
          <DateInput value={date} onChange={(e) => e.target.value && onDateChange(e.target.value)} />
        </Field>
      )}
      {tracker.fields.map((f, i) => (
        <div key={f.key} style={f.type === 'text' || f.type === 'rating' ? { gridColumn: '1 / -1' } : undefined}>
          <Field label={f.label}>
            <FieldInput
              field={f}
              value={values[f.key]}
              values={values}
              onChange={(v) => onChange(f.key, v)}
              onOther={onChange}
              autoFocus={i === 0 && !onDateChange}
            />
          </Field>
        </div>
      ))}
    </div>
  );
}

export const TrackerIcon = ({ areaIcon, size = 16 }) => <Icon name={areaIcon} size={size} />;
