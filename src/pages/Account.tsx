import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LargeLockup } from '../components/Logo';
import { Button, ButtonLink, Card, Choice, ErrorNote, Field, Loading, PageHeader, useLoad } from '../components/ui';
import { clearHistory } from '../lib/history';
import { api } from '../lib/api';
import { useApp } from '../lib/state';

export function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const [problem, setProblem] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    const wrong = !sent ? (/^\S+@\S+\.\S+$/.test(email) ? '' : 'Please type your email address, like name@example.com.')
      : (/^\d{6}$/.test(code) ? '' : 'The code is the 6 numbers in the email.');
    setProblem(wrong);
    if (wrong) return;
    try {
      if (!sent) { await api.requestCode(email); setSent(true); }
      else { await api.verify(email, code); navigate('/settings'); }
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <form onSubmit={submit} className="stack" noValidate>
      <LargeLockup />
      <PageHeader title="Sign in with your email">No password. Signing in lets you get reminders and see your saved cases on another device. You do not need it to check someone.</PageHeader>
      <div className="card">
        {!sent ? (
          <Field id="email" label="Email address" help="We send a 6-digit code to this address." problem={problem}>
            <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
        ) : (
          <Field id="code" label={`The 6-digit code we sent to ${email}`} help="It can take a minute. Check your spam folder too." problem={problem}>
            <input id="code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
          </Field>
        )}
        <ErrorNote message={error} />
        <div className="row">
          <Button type="submit">{sent ? 'Sign in' : 'Send me a code'}</Button>
          {sent && <Button variant="secondary" onClick={() => { setSent(false); setCode(''); setProblem(''); }}>Back</Button>}
        </div>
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
    if (!name.trim()) return setProblem('Please type their name.');
    try { await api.addTrusted(name.trim(), email.trim()); setName(''); setEmail(''); setProblem(''); await reload(); }
    catch (err) { setProblem((err as Error).message); }
  }

  return (
    <div className="stack-lg">
      <PageHeader title="Trusted people">Add someone you would like a second opinion from. They are not told, and nothing is shared, until you press share.</PageHeader>
      <ErrorNote message={error} />
      {!data ? <Loading /> : !data.people.length ? <p className="muted">You have not added anyone yet.</p> : (
        <ul className="stack plain">
          {data.people.map((p) => (
            <li key={p.id} className="card">
              <div className="stack-sm"><h2>{p.name}</h2><p className="muted">{p.email ?? 'No email added'}</p></div>
              <Button variant="text" onClick={async () => { await api.removeTrusted(p.id); await reload(); }}>Remove<span className="sr-only"> {p.name}</span></Button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="card" noValidate>
        <h2>Add someone</h2>
        <Field id="tname" label="Their name" help="A first name is enough."><input id="tname" type="text" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field id="temail" label="Their email (optional)" help="Only needed if you want us to send them the summary."><input id="temail" type="email" maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <ErrorNote message={problem} />
        <Button type="submit">Add person</Button>
      </form>
    </div>
  );
}

export function Settings() {
  const { theme, setTheme, size, setSize, helper, setHelper, reset } = useApp();
  const me = useLoad(api.me);
  const [message, setMessage] = useState('');

  return (
    <div className="stack">
      <PageHeader title="Settings and privacy">How Second Look looks, and what it keeps about you.</PageHeader>

      <fieldset className="card">
        <legend className="sr-only">How it looks</legend>
        <h2>How it looks</h2>
        <Choice type="radio" name="theme" checked={theme !== 'dark'} onChange={() => setTheme('light')}>Light</Choice>
        <Choice type="radio" name="theme" checked={theme === 'dark'} onChange={() => setTheme('dark')}>Dark</Choice>
        <h3>Text size</h3>
        <div className="row">
          <Button variant="secondary" aria-label="A- smaller text" disabled={size <= 0} onClick={() => setSize(size - 1)}>A-</Button>
          <Button variant="secondary" aria-label="A, normal text size" aria-pressed={size === 0} onClick={() => setSize(0)}>A</Button>
          <Button variant="secondary" aria-label="A+ bigger text" disabled={size >= 2} onClick={() => setSize(size + 1)}>A+</Button>
        </div>
        <Choice type="checkbox" name="helper" checked={helper} onChange={setHelper}>I’m helping someone else</Choice>
      </fieldset>

      <section className="card">
        <h2>Sign in</h2>
        {me.data?.email ? (
          <><p>You are signed in as {me.data.email}.</p><Button variant="secondary" onClick={async () => { await api.signOut(); reset(); await me.reload(); }}>Sign out</Button></>
        ) : <ButtonLink variant="secondary" to="/sign-in">Sign in with email</ButtonLink>}
      </section>

      <section className="card">
        <h2>Your privacy</h2>
        <ul>
          <li>Screenshots are never stored by us. Past results, with short quotes, stay on this device until you delete them.</li>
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
        <p className="row"><Link to="/privacy">Privacy policy</Link><Link to="/terms">Terms of use</Link></p>
      </section>

      <section className="card" id="delete">
        <h2>Delete my data</h2>
        <p>Removes your past checks on this device, saved cases, trusted people, shared links, reminders and sign-in.</p>
        <Button variant="secondary" onClick={async () => {
          if (!confirm('Delete all your Second Look data? This cannot be undone.')) return;
          try { await api.deleteAll(); reset(); clearHistory(); localStorage.clear(); setTheme(theme); await me.reload(); setMessage('Your data has been deleted.'); }
          catch (e) { setMessage((e as Error).message); }
        }}>Delete my data</Button>
        <p role="status">{message}</p>
      </section>
    </div>
  );
}
