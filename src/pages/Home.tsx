import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CORE_RULE } from '../../shared/flags';
import { SAMPLES, type Sample } from '../../shared/samples';
import { ListChecks, MessageSquareText, ShieldCheck } from 'lucide-react';
import { Helplines } from '../components/Helplines';
import { LogoIcon } from '../components/Logo';
import { ButtonLink, Choice, ErrorNote, Loading, Tag } from '../components/ui';
import { api } from '../lib/api';
import { emptyDraft, useApp } from '../lib/state';

const HOW = [
  [MessageSquareText, 'Add the chat', 'Paste the messages or add screenshots, and say what you are being asked for.'],
  [ListChecks, 'Answer a few questions', 'Where you met, how long you have talked, and whether you have met in person.'],
  [ShieldCheck, 'See what to do next', 'The warning signs in your own conversation, and calm steps to take.'],
] as const;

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

  return (
    <div className="stack-lg">
      <section className="centre" aria-label="Welcome">
        <LogoIcon size={72} />
        <h1>A calm second opinion before you send money to someone you met online.</h1>
        <p>{CORE_RULE}</p>
        <div className="row">
          <ButtonLink to="/check" onClick={reset}>Check someone</ButtonLink>
          <ButtonLink variant="secondary" to="/after-loss">I already sent money</ButtonLink>
        </div>
        <p className="small muted">No sign-up needed. Your chat is not kept unless you choose to save it.</p>
      </section>

      <section className="stack" aria-labelledby="how">
        <h2 id="how">How it works</h2>
        <ol className="grid plain">
          {HOW.map(([Icon, title, text]) => (
            <li key={title}>
              <div className="card">
                <span className="card-icon"><Icon size={24} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="stack" aria-labelledby="try">
        <h2 id="try">Try a sample case</h2>
        <p className="muted">These people and messages are made up.</p>
        <ErrorNote message={error} />
        <ul className="grid plain">
          {SAMPLES.map((s) => (
            <li key={s.id}>
              <button type="button" className="card pressable" onClick={() => open(s)}>
                <Tag tone={s.kind === 'scam' ? 'stop' : 'low'}>{s.kind === 'scam' ? 'Scam pattern' : 'Everyday chat'}</Tag>
                <h3>{s.title}</h3>
                <span className="small muted">{s.blurb}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <Choice type="checkbox" name="helper" checked={helper} onChange={setHelper}>
        <strong>I’m helping someone else</strong>
        <span className="small muted"><br />Sit together. It is their information, and they choose what is shared.</span>
      </Choice>

      <section className="card" aria-labelledby="lines">
        <h2 id="lines">If you need help now</h2>
        <Helplines />
      </section>
    </div>
  );
}
