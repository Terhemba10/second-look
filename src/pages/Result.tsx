import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CORE_RULE, LEVEL_TEXT } from '../../shared/flags';
import { FACE_SWAP_WARNING, REAL_WORLD_TESTS, showsDistress } from '../../shared/links';
import type { CheckInput, CheckResult, FlagHit, ResearchItem } from '../../shared/types';
import { AiConsent } from '../components/AiConsent';
import { SharePanel } from '../components/SharePanel';
import { Choice, CrisisNote, Empty, ErrorNote, Pill, Timeline } from '../components/ui';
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
        <button type="button" className="btn ghost" disabled={!agree || busy} onClick={async () => {
          setBusy(true); setError('');
          try {
            setResult(await api.check({ ...input, aiConsent: true }));
            setDraft((d) => ({ ...d, aiConsent: true }));
          } catch (e) { setError((e as Error).message); }
          setBusy(false);
        }}>{busy ? 'Checking…' : 'Run the AI check too'}</button>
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
    <section className="card" aria-labelledby="research">
      <h2 id="research">Check their details</h2>
      {!has ? <p>Add a photo, phone number, email, website, wallet or username in “Check someone” and I can look for scam signals.</p> : (
        <>
          <p>I only look for scam warning signs. I do not look for where anyone lives or works.</p>
          <button type="button" className="btn ghost" disabled={busy} onClick={async () => {
            setBusy(true); setError('');
            try { setItems((await api.research(input.about)).items); } catch (e) { setError((e as Error).message); }
            setBusy(false);
          }}>{busy ? 'Checking…' : 'Check these details'}</button>
          <ErrorNote message={error} />
          <div aria-live="polite">
            {items && (
              <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>
                {items.map((i) => (
                  <li key={i.subject}>
                    <span className={`pill ${i.label}`}>{labels[i.label]}</span>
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
    </section>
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
    <section className="card" id="pause" aria-labelledby="pause-h">
      <h2 id="pause-h">Pause for 24 hours</h2>
      <p>While you wait, try these real-world tests:</p>
      <ul>{REAL_WORLD_TESTS.map((t) => <li key={t}>{t}</li>)}</ul>
      <p className="note warn">{FACE_SWAP_WARNING}</p>
      <div className="row">
        <button type="button" className="btn" onClick={remind}>Email me a reminder tomorrow</button>
        <button type="button" className="btn ghost" onClick={downloadReminder}>Add to my calendar</button>
        <Link to="/sign-in">Sign in for email reminders</Link>
      </div>
      <p role="status">{message}</p>
    </section>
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
    return <Empty><h1>No result yet</h1><p>Results are not kept after you close the page.</p><Link className="btn" to="/check">Check someone</Link></Empty>;
  }

  const text = LEVEL_TEXT[result.level];
  const top = result.flags.slice(0, 5);
  const rest = result.flags.slice(5);
  const quotes = result.flags.flatMap((f) => f.quotes.map((q) => q.replace(/^…|…$/g, '')));
  const distress = showsDistress(result.messages.filter((m) => m.from === 'me').map((m) => m.text).join(' '));
  const payments = draft.payments ?? [];
  const caseData = caseFrom(draft, result, keepChat);

  return (
    <div className="stack">
      {sample && <p className="note">Sample case: {sample}. Everyone in it is made up.</p>}
      <div className={`banner ${result.level}`}>
        <p><Pill level={result.level} /></p>
        <h1>{text.headline}</h1>
        <p>{text.sub}</p>
      </div>

      {distress && <CrisisNote />}

      {result.level === 'stop' && (
        <section className="card" aria-labelledby="next">
          <h2 id="next">Three next steps</h2>
          <ol className="stack">
            <li><strong>Do not send anything yet. Pause for 24 hours.</strong><br /><a href="#pause">See how to use the pause</a></li>
            <li><strong>Talk to someone you trust.</strong><br /><button type="button" className="btn" onClick={() => setSharing(true)}>Share this with someone I trust</button></li>
            <li><strong>If you already sent money, contact your bank right away.</strong><br /><Link to="/after-loss">Get help now</Link></li>
          </ol>
        </section>
      )}
      {result.level !== 'stop' && (
        <button type="button" className="btn ghost" onClick={() => setSharing(true)}>Share this with someone I trust</button>
      )}
      {sharing && <SharePanel data={caseData} />}

      {result.masked.length > 0 && <p className="note warn">I hid a {result.masked.join(' and a ')} before checking.</p>}
      {result.usedAI
        ? <p className="note">The built-in rules and the AI both looked at this.{result.ai && ` AI checks left today: ${result.ai.left} of ${result.ai.limit}.`}</p>
        : <p className="note">This check used the built-in rules only, without AI.{result.fallbackReason && ` ${result.fallbackReason}.`}</p>}
      {!result.usedAI && result.messages.length > 0 && <AiAgain input={draft} result={result} />}
      {result.notes.map((n) => <p key={n} className="note">{n}</p>)}

      <section aria-labelledby="why">
        <h2 id="why">{top.length ? 'Why' : 'What I looked for'}</h2>
        {top.length ? <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>{top.map((f) => <Reason key={f.id} flag={f} />)}</ul>
          : <p>Requests for gift cards, crypto, secret or urgent payments, frozen-card stories and other common patterns. None showed up.</p>}
        {rest.length > 0 && (
          <details>
            <summary>Show {rest.length} more warning {rest.length === 1 ? 'sign' : 'signs'}</summary>
            <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>{rest.map((f) => <Reason key={f.id} flag={f} />)}</ul>
          </details>
        )}
      </section>

      {payments.length > 0 && (
        <section className="card" aria-labelledby="pay">
          <h2 id="pay">Payments so far</h2>
          <Timeline payments={payments} />
        </section>
      )}

      {result.messages.length > 0 && (
        <details className="card">
          <summary>See the warning signs in the conversation</summary>
          <p className="small muted">Highlighted messages matched something above.</p>
          <ul className="chat stack" tabIndex={0} aria-label="Conversation">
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

      {result.level !== 'low' && <Pause />}
      <Research input={draft} />
      <BankHelper input={draft} />

      <section className="note">
        <h2>I might be wrong</h2>
        <p>I cannot verify who anyone is. An honest person can set off a warning too. These signs are a reason to check, not proof about them.</p>
        <p><strong>{CORE_RULE}</strong></p>
      </section>

      <section className="card" aria-labelledby="save">
        <h2 id="save">Keep this case?</h2>
        {saved ? <p role="status">Saved. <Link to={`/cases/${saved}`}>Open it to log payments</Link>.</p> : (
          <>
            <p>If you do nothing, the conversation is deleted when you leave.</p>
            <Choice type="checkbox" name="keep" checked={keepChat} onChange={setKeepChat}>Also keep the conversation text</Choice>
            <button type="button" className="btn ghost" onClick={async () => {
              try { setSaved((await api.saveCase(caseData)).id); setError(''); } catch (e) { setError((e as Error).message); }
            }}>Save this case</button>
            <ErrorNote message={error} />
          </>
        )}
      </section>

      <button type="button" className="btn quiet" onClick={() => { reset(); navigate('/'); }}>Clear this and start again</button>
    </div>
  );
}
