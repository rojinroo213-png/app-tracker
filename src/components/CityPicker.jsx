import { useEffect, useId, useState } from 'react';
import { Field } from './ui';

const where = (p) => [p.name, p.admin1 !== p.name && p.admin1, p.country].filter(Boolean).join(', ');

/**
 * Type a few letters, then choose a real city. `onChange` gets the text as typed;
 * `onPick` gets the chosen place with its position, so the weather is for the right one.
 */
export default function CityPicker({ value, picked, onChange, onPick, onState }) {
  const id = useId();
  const [list, setList] = useState([]);
  const [active, setActive] = useState(0);
  const [state, setState] = useState('idle'); // idle | searching | none | offline
  const [open, setOpen] = useState(false);
  const query = value.trim();

  useEffect(() => { onState?.(state); }, [state]);

  useEffect(() => {
    if (!open || query.length < 2) { setList([]); setState('idle'); return undefined; }
    const stop = new AbortController();
    const t = setTimeout(async () => {
      setState('searching');
      try {
        const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&name=${encodeURIComponent(query)}`, { signal: stop.signal });
        if (!res.ok) throw new Error('search failed');
        const found = (await res.json()).results ?? [];
        setList(found);
        setActive(0);
        setState(found.length ? 'idle' : 'none');
      } catch (err) {
        if (err.name !== 'AbortError') { setList([]); setState('offline'); }
      }
    }, 300);
    return () => { clearTimeout(t); stop.abort(); };
  }, [query, open]);

  const choose = (p) => {
    onPick({ name: p.name, label: where(p), lat: p.latitude, lon: p.longitude });
    setOpen(false);
    setList([]);
  };
  const keys = (e) => {
    if (!list.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % list.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i - 1 + list.length) % list.length); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(list[active]); }
    else if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div className="city">
      <Field label="City for weather" filled={Boolean(query)}>
        <input value={value} placeholder="Start typing a city" autoComplete="off" role="combobox" aria-expanded={list.length > 0} aria-controls={id} aria-autocomplete="list"
          onChange={(e) => { setOpen(true); onChange(e.target.value); }} onKeyDown={keys} />
      </Field>
      {list.length > 0 && (
        <ul className="card flush list options" id={id} role="listbox">
          {list.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === active}>
              <button type="button" className="list-row" onClick={() => choose(p)}>
                <span className="grow"><strong>{p.name}</strong><small>{where(p)}</small></span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {state === 'searching' && <p className="muted small">Searching…</p>}
      {state === 'none' && <p className="muted small">No city by that name. Check the spelling.</p>}
      {state === 'offline' && <p className="muted small">City search is not reachable right now. You can still save the name.</p>}
      {picked && query === picked.name && <p className="muted small">Weather for {picked.label}.</p>}
    </div>
  );
}
