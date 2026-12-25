/** The first screen: sign in or create an account. Also "forgot password" and the waiting screens. */
import { useState } from 'react';
import { Mascot, Wordmark } from '../components/ui';
import { Text } from '../components/fields';
import { changePassword, emailLink, resetPassword, signIn, signUp } from '../lib/cloud';
import { useStore } from '../lib/store';

const Shell = ({ children }) => (
  <div className="page tint-peach onboarding center"><main>{children}</main></div>
);

/** The form itself, shared by the first screen and Settings › Account and sync. */
export function AuthForm({ onOffline }) {
  const [mode, setMode] = useState('in'); // 'in' | 'up' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState('');
  const [error, setError] = useState(emailLink?.error ? 'That email link has expired or was already used. Sign in, or ask for a new one.' : '');
  const [unreachable, setUnreachable] = useState(false);

  const switchTo = (next) => { setMode(next); setError(''); setSent(''); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(''); setSent('');
    try {
      if (mode === 'forgot') {
        await resetPassword(email);
        setSent(`If ${email} has an account, a link to choose a new password is on its way.`);
      } else if (mode === 'up') {
        const res = await signUp(email, password);
        if (!res.session) {
          setMode('in');
          setPassword('');
          setSent(`We sent a link to ${email}. Open it to confirm your account, then sign in here.`);
        }
      } else {
        await signIn(email, password);
      }
    } catch (err) {
      setError(err.message);
      setUnreachable(/could not reach/i.test(err.message));
    }
    setBusy(false);
  };

  return (
    <form className="card stack auth-card" onSubmit={submit}>
      {mode === 'forgot' ? <h2>Reset your password</h2> : (
        <div className="segmented" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'in'} onClick={() => switchTo('in')}>Sign in</button>
          <button type="button" role="tab" aria-selected={mode === 'up'} onClick={() => switchTo('up')}>Create account</button>
        </div>
      )}
      {sent && <p className="ok" role="status">{sent}</p>}
      <Text label="Email" type="email" name="email" required autoComplete="email" value={email} onChange={setEmail} />
      {mode !== 'forgot' && (
        <Text label="Password" type="password" name="password" required minLength={6} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={password} onChange={setPassword} />
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary block" disabled={busy}>
        {busy ? 'Working…' : mode === 'up' ? 'Create account' : mode === 'forgot' ? 'Email me a link' : 'Sign in'}
      </button>
      {mode === 'in' && <button type="button" className="link" onClick={() => switchTo('forgot')}>Forgot password?</button>}
      {mode === 'forgot' && <button type="button" className="link" onClick={() => switchTo('in')}>Back to sign in</button>}
      {unreachable && onOffline && <button type="button" className="link" onClick={onOffline}>Continue without signing in for now</button>}
    </form>
  );
}

export default function Auth({ onOffline }) {
  const { loadSample } = useStore();
  return (
    <Shell>
      <Mascot mood="logo" size={150} />
      <h1 className="auth-name"><Wordmark height={44} /></h1>
      <p className="muted">Sign in once and your days save themselves, on your phone and your computer.</p>
      <AuthForm onOffline={onOffline} />
      <button className="link" onClick={loadSample}>Try it with sample data</button>
    </Shell>
  );
}

/** Shown after opening a "forgot password" link. */
export function NewPassword({ onDone }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <Shell>
      <Mascot mood="thinking" size={140} />
      <h1>Choose a new password</h1>
      <form className="card stack auth-card" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true); setError('');
        try { await changePassword(password); onDone(); } catch (err) { setError(err.message); setBusy(false); }
      }}>
        <Text label="New password" type="password" name="password" required minLength={6} autoComplete="new-password" value={password} onChange={setPassword} />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary block" disabled={busy}>{busy ? 'Working…' : 'Save password'}</button>
      </form>
      <button className="link" onClick={onDone}>Not now</button>
    </Shell>
  );
}

/** While the session is read, or a new device fetches the account for the first time. */
export function Splash({ message, onRetry, onSkip }) {
  return (
    <Shell>
      <Mascot mood="logo" size={140} />
      {message && <p className="muted" role="status">{message}</p>}
      {onRetry && <button className="btn primary block" onClick={onRetry}>Try again</button>}
      {onSkip && <button className="link" onClick={onSkip}>Continue anyway</button>}
    </Shell>
  );
}
