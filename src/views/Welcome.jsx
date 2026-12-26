import { useState } from 'react';
import { Art, Logo, Mascot, Wordmark, catVars } from '../components/ui';
import { CATEGORIES } from '../data/categories';
import { useRoute } from '../lib/router';
import { useStore } from '../lib/store';

export default function Welcome() {
  const { profile, setProfile, loadSample, sync } = useStore();
  const { route, go } = useRoute();
  const [picked, setPicked] = useState(profile.categories);
  const finish = (categories) => { setProfile({ onboarded: true, categories }); go('home', {}, { replace: true }); };

  if (route.view === 'areas') {
    const flip = (id) => setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
    return (
      <div className="page tint-lilac onboarding">
        <main>
          <h1>What do you want to track?</h1>
          <p className="muted">Pick your categories. You can change this later.</p>
          <div className="areas">
            {CATEGORIES.filter((c) => !c.custom).map((c) => (
              <button key={c.id} className="card area" style={catVars(c.id)} aria-pressed={picked.includes(c.id)} onClick={() => flip(c.id)}>
                <Art name={c.id} size={72} />
                <strong>{c.short || c.name}</strong>
              </button>
            ))}
          </div>
          <button className="btn primary block" disabled={!picked.length} onClick={() => finish(picked)}>Continue</button>
        </main>
      </div>
    );
  }

  return (
    <div className="page tint-peach onboarding center">
      <main>
        <Mascot mood="hello" size={260} />
        <div className="brand"><Logo /><Wordmark height={40} /></div>
        <h1>Your whole life, in one place.</h1>
        <p className="muted">Plan your day, schedule what is coming, and log what actually happened. Then see how your life is changing over time.</p>
        <div className="chips wrap center">
          {CATEGORIES.slice(0, 6).map((c) => <span key={c.id} className="badge" style={catVars(c.id)}>{c.short || c.name}</span>)}
        </div>
        <button className="btn primary block" onClick={() => go('areas')}>Get started</button>
        <button className="btn block" onClick={() => { loadSample(); go('home', {}, { replace: true }); }}>Look around with sample data</button>
        <button className="link" onClick={() => finish(profile.categories)}>Skip for now</button>
        {!sync.user && <button className="link" onClick={() => { setProfile({ onboarded: true }); go('settings', { section: 'account' }, { replace: true }); }}>I already have an account</button>}
      </main>
    </div>
  );
}
