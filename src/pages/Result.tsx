import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CORE_RULE } from '../../shared/flags';
import { FACE_SWAP_WARNING, REAL_WORLD_TESTS, showsDistress } from '../../shared/links';
import type { CheckInput, CheckResult, FlagHit, ResearchItem } from '../../shared/types';
import { AiConsent } from '../components/AiConsent';
import { SharePanel } from '../components/SharePanel';
import { Button, ButtonLink, Card, Choice, CrisisNote, Empty, ErrorNote, Note, Pill, StatusBanner, Tag, Timeline } from '../components/ui';
import { api } from '../lib/api';
import { downloadReminder } from '../lib/files';
import { useApp } from '../lib/state';
import type { CaseData } from '../lib/types';

export function caseFrom(input: CheckInput, result: CheckResult, keepChat: boolean): CaseData {
  return {
    name: input.about.name?.trim() || 'Unnamed person',
    platform: input.platform,
    level: result.level,
    flags: result.flags.map((f) => ({ id: f.id, quotes: f.quotes.map((q) => q.slice(0, 220)) })),
    chatText: keepChat ? input.chatText || undefined : undefined,
    payments: input.payments ?? [],
  };
}

const Reason = ({ flag }: { flag: FlagHit }) => (
  <li className="card">
    <Pill level={flag.severity} />
    <h3>{flag.title}</h3>
    <p>{flag.explain}</p>
    {flag.quotes.map((q) => <blockquote key={q}>“{q}”</blockquote>)}
    {!flag.quotes.length && flag.from.includes('you') && <p className="small muted">From your answers.</p>}
  </li>
);

/** Lets someone who skipped the AI box (for example on a sample case) run it afterwards. */
function AiAgain({ input, result }: { input: CheckInput; result: CheckResult }) {
  const { setResult, setDraft } = useApp();
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <section className="stack" aria-label="AI check">
      <AiConsent status={result.ai} checked={agree} onChange={setAgree} />
      {result.ai?.state === 'ready' && (
        <Button variant="secondary" disabled={!agree || busy} onClick={async () => {
          setBusy(true); setError('');
          try {
            setResult(await api.check({ ...input, aiConsent: true }));
            setDraft((d) => ({ ...d, aiConsent: true }));
          } catch (e) { setError((e as Error).message); }
          setBusy(false);
        }}>{busy ? 'Checking…' : 'Run the AI check too'}</Button>
      )}
      <ErrorNote message={error} />
    </section>
  );
}

function Research({ input }: { input: CheckInput }) {
  const [items, setItems] = useState<ResearchItem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const has = Object.entries(input.about).some(([k, v]) => k !== 'name' && v);
  const labels = { warning: 'Found a warning sign', nothing: 'Found nothing', unchecked: 'Could not check' };

  return (
    <Card id="research" title="Check their details">
      {!has ? <p>Add a photo, phone number, email, website, wallet or username in “Check someone” and I can look for scam signals.</p> : (
        <>
          <p>I only look for scam warning signs. I do not look for where anyone lives or works.</p>
          <Button variant="secondary" disabled={busy} onClick={async () => {
            setBusy(true); setError('');
            try { setItems((await api.research(input.about)).items); } catch (e) { setError((e as Error).message); }
            setBusy(false);
          }}>{busy ? 'Checking…' : 'Check these details'}</Button>
          <ErrorNote message={error} />
          <div aria-live="polite">
            {items && (
              <ul className="stack plain">
                {items.map((i) => (
                  <li key={i.subject} className="stack-sm">
                    <Tag tone={i.label}>{labels[i.label]}</Tag>
                    <h3>{i.subject}</h3>
                    <p>{i.detail}</p>
                    <ul>{i.links.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer">{l.title}</a></li>)}</ul>
                  </li>
                ))}
              </ul>
            )}
            {items && <p className="small muted">“Found nothing” does not mean someone is who they say they are.</p>}
          </div>
        </>
      )}
    </Card>
  );
}

function BankHelper({ input }: { input: CheckInput }) {
  const met = input.facts.metInPerson === 'yes';
  const qa = [
    ['What is this payment for?', 'Say the real reason, even if you were asked to say something else.'],
    ['Who are you paying?', met ? 'Say who they are and how you know them.' : 'Say it is someone you met online and have not met in person.'],
    ['Have you met them in person?', met ? 'Yes. Say when and where.' : 'No.'],
    ['Has anyone told you what to say to us?', 'Tell them exactly what you were told, including any request to keep it private.'],
    ['Is anyone rushing you?', 'Say yes if you have been told it must be today.'],
  ];
  return (
    <details className="card">
      <summary>What to say to my bank</summary>
      <p>Your bank asks questions to protect you. Short, honest answers help them do that. You are not in trouble.</p>
      {qa.map(([q, a]) => <p key={q}><strong>“{q}”</strong><br />{a}</p>)}
      <p><strong>You can also say:</strong> “Please check this payment with me. I am worried it might be a scam.”</p>
    </details>
  );
}

function Pause() {
  const [message, setMessage] = useState('');
  async function remind() {
    try {
      await api.reminder();
      setMessage('Done. I will email you a reminder in a day or two.');
    } catch (e) {
      setMessage(`${(e as Error).message} You can add it to your calendar instead.`);
    }
  }
  return (
    <Card id="pause" title="Pause for 24 hours">
      <p>While you wait, try these real-world tests:</p>
      <ul>{REAL_WORLD_TESTS.map((t) => <li key={t}>{t}</li>)}</ul>
      <Note warn><p>{FACE_SWAP_WARNING}</p></Note>
      <div className="row">
        <Button variant="secondary" onClick={remind}>Email me a reminder tomorrow</Button>
        <Button variant="secondary" onClick={downloadReminder}>Add to my calendar</Button>
        <Link to="/sign-in">Sign in for email reminders</Link>
      </div>
      <p role="status">{message}</p>
    </Card>
  );
}

export function Result() {
  const { result, draft, reset } = useApp();
  const navigate = useNavigate();
  const sample = (useLocation().state as { sample?: string } | null)?.sample;
  const [sharing, setSharing] = useState(false);
  const [keepChat, setKeepChat] = useState(false);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');

  if (!result) {
    return (
      <Empty>
        <h1>No result yet</h1>
        <p className="muted">Results are not kept after you close the page.</p>
        <ButtonLink to="/check">Check someone</ButtonLink>
      </Empty>
    );
  }

  const top = result.flags.slice(0, 5);
  const rest = result.flags.slice(5);
  const quotes = result.flags.flatMap((f) => f.quotes.map((q) => q.replace(/^…|…$/g, '')));
  const distress = showsDistress(result.messages.filter((m) => m.from === 'me').map((m) => m.text).join(' '));
  const payments = draft.payments ?? [];
  const caseData = caseFrom(draft, result, keepChat);
  const share = <Button variant={result.level === 'stop' ? 'primary' : 'secondary'} onClick={() => setSharing(true)}>Share this with someone I trust</Button>;

  return (
    <div className="stack-lg">
      <div className="stack">
        {sample && <p className="small muted">Sample case: {sample}. Everyone in it is made up.</p>}
        <StatusBanner level={result.level} />
        {distress && <CrisisNote />}
        {result.masked.length > 0 && <Note warn><p>I hid a {result.masked.join(' and a ')} before checking.</p></Note>}
        {result.notes.map((n) => <Note key={n}><p>{n}</p></Note>)}
        <p className="small muted">
          {result.usedAI
            ? `The built-in rules and the AI both looked at this.${result.ai ? ` AI checks left today: ${result.ai.left} of ${result.ai.limit}.` : ''}`
            : `This check used the built-in rules only, without AI.${result.fallbackReason ? ` ${result.fallbackReason}.` : ''}`}
        </p>
      </div>

      <section className="stack" aria-labelledby="why">
        <h2 id="why">{top.length ? 'What I noticed' : 'What I looked for'}</h2>
        {top.length ? <ul className="stack plain">{top.map((f) => <Reason key={f.id} flag={f} />)}</ul>
          : <p>Requests for gift cards, crypto, secret or urgent payments, frozen-card stories and other common patterns. None showed up.</p>}
        {rest.length > 0 && (
          <details>
            <summary>Show {rest.length} more warning {rest.length === 1 ? 'sign' : 'signs'}</summary>
            <ul className="stack plain">{rest.map((f) => <Reason key={f.id} flag={f} />)}</ul>
          </details>
        )}
        {result.messages.length > 0 && (
          <details className="card">
            <summary>See the warning signs in the conversation</summary>
            <p className="small muted">Highlighted messages matched something above.</p>
            <ul className="chat" tabIndex={0} aria-label="Conversation">
              {result.messages.map((m, i) => {
                const flagged = m.from !== 'me' && quotes.some((q) => m.text.includes(q));
                return (
                  <li key={i} className={`${m.from === 'me' ? 'me' : ''} ${flagged ? 'flagged' : ''}`}>
                    <strong>{m.from === 'me' ? 'You' : (m.name ?? 'Them')}:</strong> {m.text}
                    {flagged && <span className="sr-only"> (warning sign)</span>}
                  </li>
                );
              })}
            </ul>
          </details>
        )}
        {!result.usedAI && result.messages.length > 0 && <AiAgain input={draft} result={result} />}
      </section>

      <section className="stack" aria-labelledby="next">
        <h2 id="next">What to do now</h2>
        <div className="card">
          {result.level === 'stop' ? (
            <ol className="steps">
              <li><strong>Do not send anything yet. Pause for 24 hours.</strong><a href="#pause">See how to use the pause</a></li>
              <li><strong>Talk to someone you trust.</strong>{share}</li>
              <li><strong>If you already sent money, contact your bank right away.</strong><Link to="/after-loss">Get help now</Link></li>
            </ol>
          ) : (
            <>
              <p>{CORE_RULE}</p>
              {share}
            </>
          )}
        </div>
        {sharing && <SharePanel data={caseData} />}
        {result.level !== 'low' && <Pause />}
      </section>

      {payments.length > 0 && <Card id="pay" title="Payments so far"><Timeline payments={payments} /></Card>}

      <div className="stack">
        <Research input={draft} />
        <BankHelper input={draft} />
      </div>

      <Card id="save" title="Keep this case?">
        {saved ? <p role="status">Saved. <Link to={`/cases/${saved}`}>Open it to log payments</Link>.</p> : (
          <>
            <p>If you do nothing, the conversation is deleted when you leave.</p>
            <Choice type="checkbox" name="keep" checked={keepChat} onChange={setKeepChat}>Also keep the conversation text</Choice>
            <Button variant="secondary" onClick={async () => {
              try { setSaved((await api.saveCase(caseData)).id); setError(''); } catch (e) { setError((e as Error).message); }
            }}>Save this case</Button>
            <ErrorNote message={error} />
          </>
        )}
      </Card>

      <div className="stack">
        <Note>
          <p><strong>I might be wrong.</strong> I cannot verify who anyone is. An honest person can set off a warning too. These signs are a reason to check, not proof about them.</p>
          {result.level === 'stop' && <p>{CORE_RULE}</p>}
        </Note>
        <Button variant="text" onClick={() => { reset(); navigate('/'); }}>Clear this and start again</Button>
      </div>
    </div>
  );
}
