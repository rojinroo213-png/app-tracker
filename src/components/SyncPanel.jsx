import { useState } from 'react';
import Icon from './Icon';
import { Card, Field, TextInput } from './ui';
import { configProblem, diagnose, signIn, signOut, signUp } from '../lib/cloud';
import { useStore } from '../lib/store';

/**
 * Sync, stated plainly.
 *
 * The app works fully without any of this, so the panel leads with what is true
 * right now — where your data is — rather than with a sign-up form.
 */
export default function SyncPanel() {
  const store = useStore();
  const { sync, syncNow, cloudConfigured } = store;

  if (!cloudConfigured) {
    return (
      <Card title="This device only" sub="Sync is not switched on for this copy of the app">
        <p className="small status--warning" style={{ margin: 0 }}>▼ {configProblem}</p>

        <p className="small muted" style={{ margin: 0 }}>
          Everything lives in this browser's storage. Nothing is uploaded and no account exists —
          which is a perfectly good way to use the app, just not on two devices at once.
        </p>

        <div>
          <p className="small" style={{ fontWeight: 560, marginBottom: 6 }}>To switch it on</p>
          <ol className="small muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>
            <li>Create a free project at supabase.com</li>
            <li>Run <code>supabase-setup.sql</code> in its SQL editor</li>
            <li>
              Put the project URL and <strong>anon public</strong> key into a <code>.env</code> file
              (locally) or your host's environment variables
            </li>
            <li><strong>Rebuild or redeploy</strong> — these are read at build time, so changing them alone does nothing</li>
          </ol>
          <p className="small muted" style={{ marginTop: 8 }}>
            The full walkthrough is in <strong>SETUP.md</strong>.
          </p>
        </div>

        <p className="small muted" style={{ margin: 0 }}>
          Until then, <strong>Export everything</strong> below moves your data between devices by hand.
        </p>
      </Card>
    );
  }

  return sync.user ? <SignedIn store={store} sync={sync} syncNow={syncNow} /> : <SignedOut />;
}

function SignedIn({ store, sync, syncNow }) {
  const meta = STATUS[sync.status] ?? STATUS.idle;
  return (
    <Card
      title="Sync"
      sub={`Signed in as ${sync.user.email}`}
      tools={
        <button className="btn btn--sm" onClick={syncNow} disabled={sync.status === 'syncing'}>
          <Icon name="refresh" size={14} /> {sync.status === 'syncing' ? 'Syncing…' : 'Sync now'}
        </button>
      }
    >
      <div className="row" style={{ gap: 10 }}>
        <span className={`status status--${meta.token}`}>
          <span className="status__icon" aria-hidden="true">{meta.icon}</span>{meta.label}
        </span>
        {sync.lastSyncedAt && (
          <span className="small muted">Last synced {new Date(sync.lastSyncedAt).toLocaleTimeString()}</span>
        )}
        {sync.pending && sync.status !== 'syncing' && <span className="small muted">· unsaved changes queued</span>}
      </div>

      {sync.message && <p className="small muted" style={{ margin: 0 }}>{sync.message}</p>}

      <p className="small muted" style={{ margin: 0 }}>
        Your logs are kept on this device and mirrored to your account, so both your phone and your
        computer stay current. Records merge one by one rather than one copy overwriting the other —
        log breakfast on your phone and dinner on your laptop and you keep both.
      </p>

      <div className="row">
        <button className="btn btn--danger" onClick={() => signOut()}>
          Sign out of this device
        </button>
        <span className="small muted">Signing out leaves the local copy untouched.</span>
      </div>
    </Card>
  );
}

const STATUS = {
  idle: { label: 'Up to date', token: 'good', icon: '●' },
  syncing: { label: 'Syncing', token: 'good', icon: '●' },
  offline: { label: 'Offline — saved here', token: 'warning', icon: '▼' },
  error: { label: 'Sync problem', token: 'critical', icon: '■' },
  signedOut: { label: 'Not signed in', token: 'warning', icon: '▼' },
};

function SignedOut() {
  const [mode, setMode] = useState('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null); setNotice(null);
    try {
      if (mode === 'up') {
        const res = await signUp(email, password);
        if (!res.session) setNotice('Account created. Check your email to confirm it, then sign in.');
      } else {
        await signIn(email, password);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Use the same logs on your phone and computer" sub="Optional — the app works fully without an account">
      <p className="small muted" style={{ margin: 0 }}>
        Sign in and this device keeps a mirror of your logs in your account, so anything you log on
        your phone shows up on your computer and the other way round. Your data leaves this device
        only once you do this.
      </p>

      <form className="stack" onSubmit={submit} style={{ gap: 12 }}>
        <div className="form-grid">
          <Field label="Email">
            <TextInput type="email" value={email} autoComplete="email" required
              onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </Field>
          <Field label="Password">
            <input className="input" type="password" value={password} required minLength={6}
              autoComplete={mode === 'up' ? 'new-password' : 'current-password'}
              onChange={(e) => setPassword(e.target.value)} placeholder="At least six characters" />
          </Field>
        </div>

        {error && <p className="small status--critical" style={{ margin: 0 }}>■ {error}</p>}
        {notice && <p className="small status--good" style={{ margin: 0 }}>● {notice}</p>}

        <div className="row">
          <button className="btn btn--primary" type="submit" disabled={busy || !email || password.length < 6}>
            <Icon name="check" size={15} /> {busy ? 'Working…' : mode === 'up' ? 'Create account' : 'Sign in'}
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => { setMode(mode === 'up' ? 'in' : 'up'); setError(null); }}>
            {mode === 'up' ? 'I already have an account' : 'Create an account instead'}
          </button>
        </div>
      </form>

      <ConnectionCheck />
    </Card>
  );
}

/** When sign-in misbehaves, the useful question is which part is broken. */
function ConnectionCheck() {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    setResult(await diagnose());
    setBusy(false);
  };

  return (
    <div className="row" style={{ borderTop: '1px solid var(--border)', paddingTop: 12, marginTop: 2 }}>
      <button type="button" className="btn btn--sm" onClick={run} disabled={busy}>
        <Icon name="refresh" size={14} /> {busy ? 'Checking…' : 'Test the connection'}
      </button>
      {result && (
        <span className={`small status--${result.ok ? 'good' : 'critical'}`}>
          {result.ok ? '●' : '■'} {result.step}: {result.detail}
        </span>
      )}
      {!result && <span className="small muted">Checks the project, the table and the security policies.</span>}
    </div>
  );
}
