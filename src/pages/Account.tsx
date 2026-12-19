import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LargeLockup } from '../components/Logo';
import { Choice, ErrorNote, Loading, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { useApp } from '../lib/state';

export function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      if (!sent) { await api.requestCode(email); setSent(true); }
      else { await api.verify(email, code); navigate('/settings'); }
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <form onSubmit={submit} className="stack">
      <LargeLockup />
      <h1>Sign in with your email</h1>
      <p>No password. Signing in lets you get reminders and see your saved cases on another device. You do not need it to check someone.</p>
      {!sent ? (
        <div><label className="field" htmlFor="email">Email address</label><input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      ) : (
        <div>
          <label className="field" htmlFor="code">The 6-digit code we sent to {email}</label>
          <input id="code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} />
          <p className="small muted">It can take a minute. Check your spam folder too.</p>
        </div>
      )}
      <ErrorNote message={error} />
      <div className="row">
        <button type="submit" className="btn">{sent ? 'Sign in' : 'Send me a code'}</button>
        {sent && <button type="button" className="btn ghost" onClick={() => { setSent(false); setCode(''); }}>Back</button>}
      </div>
    </form>
  );
}

export function Trusted() {
  const { data, error, reload } = useLoad(api.trusted);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [problem, setProblem] = useState('');

  async function add(e: FormEvent) {
    e.preventDefault();
    try { await api.addTrusted(name.trim(), email.trim()); setName(''); setEmail(''); setProblem(''); await reload(); }
    catch (err) { setProblem((err as Error).message); }
  }

  return (
    <div className="stack">
      <h1>Trusted people</h1>
      <p>Add someone you would like a second opinion from. They are not told, and nothing is shared, until you press share.</p>
      <ErrorNote message={error} />
      {!data ? <Loading /> : (
        <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>
          {data.people.map((p) => (
            <li key={p.id} className="card row spread">
              <span><strong>{p.name}</strong><br /><span className="muted">{p.email ?? 'No email added'}</span></span>
              <button type="button" className="btn quiet" onClick={async () => { await api.removeTrusted(p.id); await reload(); }}>Remove<span className="sr-only"> {p.name}</span></button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="card stack">
        <h2>Add someone</h2>
        <div><label className="field" htmlFor="tname">Their name</label><input id="tname" type="text" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><label className="field" htmlFor="temail">Their email (optional)</label><input id="temail" type="email" maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <ErrorNote message={problem} />
        <button type="submit" className="btn">Add person</button>
      </form>
    </div>
  );
}

export function Settings() {
  const { theme, setTheme, helper, setHelper, reset } = useApp();
  const me = useLoad(api.me);
  const [message, setMessage] = useState('');

  return (
    <div className="stack">
      <h1>Settings and privacy</h1>

      <fieldset className="card">
        <legend className="sr-only">How it looks</legend>
        <h2>How it looks</h2>
        <Choice type="radio" name="theme" checked={theme !== 'dark'} onChange={() => setTheme('light')}>Light</Choice>
        <Choice type="radio" name="theme" checked={theme === 'dark'} onChange={() => setTheme('dark')}>Dark</Choice>
        <Choice type="checkbox" name="helper" checked={helper} onChange={setHelper}>I’m helping someone else</Choice>
      </fieldset>

      <section className="card">
        <h2>Sign in</h2>
        {me.data?.email ? (
          <><p>You are signed in as {me.data.email}.</p><button type="button" className="btn ghost" onClick={async () => { await api.signOut(); reset(); await me.reload(); }}>Sign out</button></>
        ) : <Link className="btn ghost" to="/sign-in">Sign in with email</Link>}
      </section>

      <section className="card">
        <h2>Your privacy</h2>
        <ul>
          <li>Chats and screenshots are not kept after a check, unless you save a case.</li>
          <li>Card numbers, codes and passwords in text are hidden before anything is sent.</li>
          <li>A chat goes to Google’s Gemini AI only if you tick the box for it.</li>
          <li>Nobody is told anything unless you share it.</li>
          <li>I never ask for bank logins, passwords, codes or ID numbers.</li>
        </ul>
        <h3>What I cannot do</h3>
        <ul>
          <li>Prove that someone is real or fake.</li>
          <li>Read private chats you do not give me.</li>
          <li>Block or reverse a payment.</li>
          <li>Give legal or financial advice.</li>
        </ul>
        <p><Link to="/privacy">Privacy policy</Link> · <Link to="/terms">Terms of use</Link></p>
      </section>

      <section className="card">
        <h2>Delete my data</h2>
        <p>Removes your saved cases, trusted people, shared links, reminders and sign-in.</p>
        <button type="button" className="btn" onClick={async () => {
          if (!confirm('Delete all your Second Look data? This cannot be undone.')) return;
          try { await api.deleteAll(); reset(); localStorage.clear(); setTheme(theme); await me.reload(); setMessage('Your data has been deleted.'); }
          catch (e) { setMessage((e as Error).message); }
        }}>Delete my data</button>
        <p role="status">{message}</p>
      </section>
    </div>
  );
}
