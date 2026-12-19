import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CORE_RULE } from '../../shared/flags';
import { SAMPLES, type Sample } from '../../shared/samples';
import { LargeLockup } from '../components/Logo';
import { Choice, ErrorNote, Loading } from '../components/ui';
import { api } from '../lib/api';
import { emptyDraft, useApp } from '../lib/state';

export function Home() {
  const { setDraft, setResult, reset, helper, setHelper } = useApp();
  const navigate = useNavigate();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function open(s: Sample) {
    setBusy(s.title);
    setError('');
    try {
      const input = { ...emptyDraft(), ...s.input };
      const result = await api.check(input);
      setDraft(input);
      setResult(result);
      navigate('/result', { state: { sample: s.title } });
    } catch (e) {
      setError((e as Error).message);
      setBusy('');
    }
  }

  // A link such as /?sample=daniel opens that sample directly (handy for demos).
  const [params] = useSearchParams();
  useEffect(() => {
    const s = SAMPLES.find((x) => x.id === params.get('sample'));
    if (s) void open(s);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (busy) return <Loading text={`Taking a look at ${busy}…`} />;

  const list = (kind: Sample['kind']) => (
    <ul className="cards">
      {SAMPLES.filter((s) => s.kind === kind).map((s) => (
        <li key={s.id}>
          <button type="button" className="card" onClick={() => open(s)}>
            <strong>{s.title}</strong>
            <span className="muted" style={{ display: 'block' }}>{s.blurb}</span>
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="stack">
      <LargeLockup />
      <div className="centre">
        <h1>A calm second opinion before you send money to someone you met online.</h1>
        <p><strong>{CORE_RULE}</strong></p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <Link className="btn" to="/check" onClick={reset}>Check someone</Link>
          <Link className="btn ghost" to="/after-loss">I already sent money</Link>
        </div>
        <p className="muted small">No sign-up needed. Your chat is not kept unless you choose to save it.</p>
      </div>

      <Choice type="checkbox" name="helper" checked={helper} onChange={setHelper}>
        <strong>I’m helping someone else</strong>
        <span className="muted" style={{ display: 'block' }}>Sit together. It is their information, and they choose what is shared.</span>
      </Choice>

      <ErrorNote message={error} />
      <section aria-labelledby="try">
        <h2 id="try">Try a sample case</h2>
        <p className="muted">These people and messages are made up.</p>
        {list('scam')}
        <h3>Everyday chats, for comparison</h3>
        {list('control')}
      </section>
    </div>
  );
}
