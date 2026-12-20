import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CORE_RULE } from '../../shared/flags';
import { DEMO, SAMPLES } from '../../shared/samples';
import { ListChecks, MessageSquareText, ShieldCheck } from 'lucide-react';
import { Helplines } from '../components/Helplines';
import { Art } from '../components/Art';
import { ButtonLink, Choice } from '../components/ui';
import { useApp } from '../lib/state';

const HOW = [
  [MessageSquareText, 'Add the chat', 'Paste the messages or add screenshots, and say what you are being asked for.'],
  [ListChecks, 'Answer a few questions', 'Where you met, how long you have talked, and whether you have met in person.'],
  [ShieldCheck, 'See what to do next', 'The warning signs in your own conversation, and calm steps to take.'],
] as const;

export function Home() {
  const { reset, helper, setHelper } = useApp();
  const navigate = useNavigate();

  // A link such as /?sample=daniel opens that example in the chat (handy for demos).
  const [params] = useSearchParams();
  useEffect(() => {
    const id = params.get('sample');
    if ([...SAMPLES, DEMO].some((x) => x.id === id)) navigate(`/check?sample=${id}`, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="stack-lg">
      <section className="centre" aria-label="Welcome">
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

      <Art />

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
