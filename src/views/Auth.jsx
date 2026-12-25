/** The first screen: sign in or create an account. Also "forgot password" and the waiting screens. */
import { useEffect, useState } from 'react';
import { Mascot, Wordmark } from '../components/ui';
import { Password, Text } from '../components/fields';
import { changePassword, emailLink, googleEnabled, resetPassword, signIn, signInWithGoogle, signUp } from '../lib/cloud';
import { useStore } from '../lib/store';

const Shell = ({ children }) => (
  <div className="page tint-peach onboarding center"><main>{children}</main></div>
);

const linkProblem = () => {
  if (!emailLink?.error) return '';
  return emailLink.code === 'otp_expired'
    ? 'That email link has expired or was already used. Sign in, or ask for a new one.'
    : 'Sign-in was not completed. Please try again.';
};

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

/** The form itself, shared by the first screen and Settings › Account and sync. */
export function AuthForm({ onOffline }) {
  const [mode, setMode] = useState('in'); // 'in' | 'up' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState('');
  const [error, setError] = useState(linkProblem);
  const [unreachable, setUnreachable] = useState(false);
  const [google, setGoogle] = useState(false);

  // The button appears only once Google has been switched on in Supabase.
  useEffect(() => {
    let alive = true;
    googleEnabled().then((on) => alive && setGoogle(on));
    return () => { alive = false; };
  }, []);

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
        <Password label="Password" name="password" required minLength={6} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={password} onChange={setPassword} />
      )}
      {mode === 'up' && <small>Make up a password just for Buddy, at least 6 characters.</small>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary block" disabled={busy}>
        {busy ? 'Working…' : mode === 'up' ? 'Create account' : mode === 'forgot' ? 'Email me a link' : 'Sign in'}
      </button>
      {mode === 'in' && <button type="button" className="link" onClick={() => switchTo('forgot')}>Forgot password?</button>}
      {google && mode !== 'forgot' && (
        <>
          <p className="or">or</p>
          <button type="button" className="btn block google" onClick={() => signInWithGoogle().catch((err) => setError(err.message))}>
            <GoogleMark /> Continue with Google
          </button>
        </>
      )}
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
        <Password label="New password" name="password" required minLength={6} autoComplete="new-password" value={password} onChange={setPassword} />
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
