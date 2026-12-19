import { useEffect, useState } from 'react';
import { CircleCheck, CircleMinus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { nextSteps, questions, whyCommon } from '../../shared/advice';
import { CORE_RULE } from '../../shared/flags';
import { howSteps } from '../../shared/how';
import { FACE_SWAP_WARNING, REAL_WORLD_TESTS, showsDistress } from '../../shared/links';
import type { About, CheckInput, CheckResult, FlagHit, Funding, How, ResearchItem } from '../../shared/types';
import { AiConsent } from './AiConsent';
import { SharePanel } from './SharePanel';
import { Button, ButtonLink, Card, Choice, CrisisNote, ErrorNote, Field, Note, Pill, StatusBanner, Tag, Timeline } from './ui';
import { maskSecrets } from '../../shared/mask';
import { ASK_FLAGS } from '../../shared/flags';
import { FUNDING_LABEL } from '../../shared/payments';
import { api } from '../lib/api';
import { downloadReminder } from '../lib/files';
import { useApp } from '../lib/state';
import type { CaseData } from '../lib/types';

export function caseFrom(input: CheckInput, result: CheckResult, keepChat: boolean): CaseData {
  return {
    name: input.about.name?.trim() || 'Unnamed person',
    platform: input.platform,
    level: result.level,
    flags: [...result.flags, ...result.general].map((f) => ({ id: f.id, quotes: f.quotes.map((q) => q.slice(0, 220)) })),
    how: { read: result.how.read, rules: result.how.rules, ai: result.how.ai },
    chatText: keepChat ? input.chatText || undefined : undefined,
    payments: input.payments ?? [],
  };
}

const Reason = ({ flag }: { flag: FlagHit }) => (
  <li className="card">
    <Pill level={flag.severity} />
    <h3>{flag.title}</h3>
    {flag.quotes.map((q, i) => (
      <figure key={q}>
        <blockquote>“{q}”</blockquote>
        {flag.speakers?.[i] && <figcaption className="small muted">Said by {flag.speakers[i]}</figcaption>}
      </figure>
    ))}
    <p>{flag.why}</p>
  </li>
);

export function HowCard({ how }: { how: Pick<How, 'read' | 'rules' | 'ai' | 'left' | 'limit'> }) {
  return (
    <section className="card" aria-labelledby="how">
      <h2 id="how">How this was checked</h2>
      <ol className="stack-sm plain">
        {howSteps(how).map((s) => (
          <li key={s.key} className={`how ${s.ok ? 'ok' : 'no'}`}>
            {s.ok ? <CircleCheck aria-hidden /> : <CircleMinus aria-hidden />}
            <span><strong>{s.title}:</strong> {s.text}</span>
          </li>
        ))}
      </ol>
      {how.limit !== undefined && <p><strong>AI checks left today: {how.left} of {how.limit}</strong></p>}
    </section>
  );
}

/** The words to check again: what the AI read, with any corrections, else what the user gave. */
function chatFrom(input: CheckInput, result: CheckResult) {
  const who = result.messages.find((m) => m.from === 'them' && m.name)?.name ?? 'Them';
  return result.transcript?.length
    ? result.transcript.map((t) => `${t.speaker === 'me' ? 'Me' : t.speaker === 'them' ? who : 'Unknown'}: ${t.text}`).join('\n')
    : input.chatText;
}

/** The words that were read, so the user can see it was their chat and put mistakes right. */
function ReadBack({ input, result }: { input: CheckInput; result: CheckResult }) {
  const { setResult, setDraft } = useApp();
  const who = result.messages.find((m) => m.from === 'them' && m.name)?.name ?? 'Them';
  const original = chatFrom(input, result);
  const [text, setText] = useState(original);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => setText(original), [original]);
  if (!original) return null;
  const title = input.fromPictures ? 'What I read from your screenshot' : 'The chat I checked';

  return (
    <details className="card">
      <summary>{title}</summary>
      {result.transcript && (
        <ol className="chat">
          {result.transcript.map((t, i) => (
            <li key={i} className={t.speaker === 'me' ? 'me' : ''}>
              <strong>{t.speaker === 'me' ? 'You' : t.speaker === 'them' ? who : 'Not sure who'}:</strong> {t.text}
              {t.time && <span className="small muted"> {t.time}</span>}
            </li>
          ))}
        </ol>
      )}
      <Field id="correct" label="Correct anything I got wrong" help={result.transcript ? 'Start each line with “Me:” or their name.' : 'This is the text as I have it.'}>
        <textarea id="correct" value={text} maxLength={40000} onChange={(e) => setText(e.target.value)} />
      </Field>
      <Button variant="secondary" disabled={busy || !text.trim() || text === original} onClick={async () => {
        setBusy(true); setError('');
        // The corrected words replace the pictures; the AI looks again if it was allowed before.
        const next: CheckInput = { ...input, chatText: text, images: [], askAI: !!input.aiConsent };
        try {
          setResult(await api.check(next));
          setDraft({ ...next, images: input.images });
        } catch (e) { setError((e as Error).message); }
        setBusy(false);
      }}>{busy ? 'Checking…' : 'Check again with my corrections'}</Button>
      <ErrorNote message={error} />
    </details>
  );
}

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
    <div className="stack">
      {!has ? <p>Under “Add a few details” you can give a phone number, email, website, wallet or username, and I will look for scam signals.</p> : (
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
    </div>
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

const ABOUT: [keyof About & string, string][] = [
  ['name', 'Name they use'], ['username', 'Profile link or username'], ['phone', 'Their phone number'], ['email', 'Their email address'],
  ['website', 'A website they sent you'], ['wallet', 'A crypto wallet address'], ['business', 'A company or organisation they mention'],
];
const PLATFORMS = ['Facebook', 'Instagram', 'WhatsApp', 'Dating app', 'X', 'Telegram', 'Text message', 'Other'];

/** Optional questions. Answering them can add warnings, never remove them. */
function Details({ input, result }: { input: CheckInput; result: CheckResult }) {
  const { setResult, setDraft } = useApp();
  const [form, setForm] = useState(input);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (patch: Partial<CheckInput>) => setForm((f) => ({ ...f, ...patch }));
  const toggle = <T,>(list: T[], item: T, on: boolean) => (on ? [...list, item] : list.filter((x) => x !== item));
  const radios = (name: string, legend: string, options: [string, string][], value: string | undefined, pick: (v: string) => void) => (
    <fieldset className="stack-sm">
      <legend><strong>{legend}</strong></legend>
      <div className="choices two">{options.map(([v, label]) => <Choice key={v} type="radio" name={name} checked={value === v} onChange={() => pick(v)}>{label}</Choice>)}</div>
    </fieldset>
  );

  return (
    <details className="card">
      <summary>Add a few details (optional)</summary>
      {radios('met', 'Have you met them in person?', [['yes', 'Yes, face to face'], ['no', 'No, not yet']], form.facts.metInPerson, (v) => set({ facts: { ...form.facts, metInPerson: v as 'yes' } }))}
      {radios('talking', 'How long have you been talking?', [['days', 'A few days'], ['weeks', 'A few weeks'], ['months', 'A few months'], ['year', 'A year or more']], form.facts.talkingFor, (v) => set({ facts: { ...form.facts, talkingFor: v as 'days' } }))}
      {radios('moved', 'Did the chat move to another app early on?', [['yes', 'Yes'], ['no', 'No'], ['unsure', 'I’m not sure']], form.facts.movedApps, (v) => set({ facts: { ...form.facts, movedApps: v as 'yes' } }))}
      <Field id="platform" label="Where did you meet them?">
        <select id="platform" value={form.platform ?? ''} onChange={(e) => set({ platform: e.target.value || undefined })}>
          <option value="">Not saying</option>
          {PLATFORMS.map((p) => <option key={p}>{p}</option>)}
        </select>
      </Field>
      <fieldset className="stack-sm">
        <legend><strong>What are they asking for?</strong></legend>
        <div className="choices">{ASK_FLAGS.map((f) => <Choice key={f.id} type="checkbox" name="asks" checked={form.asks.includes(f.id)} onChange={(on) => set({ asks: toggle(form.asks, f.id, on) })}>{f.ask}</Choice>)}</div>
      </fieldset>
      <fieldset className="stack-sm">
        <legend><strong>Where would the money come from?</strong></legend>
        <div className="choices two">{(Object.entries(FUNDING_LABEL) as [Funding, string][]).map(([v, label]) => <Choice key={v} type="checkbox" name="funding" checked={form.funding.includes(v)} onChange={(on) => set({ funding: toggle(form.funding, v, on) })}>{label}</Choice>)}</div>
      </fieldset>
      <p className="muted">What you know about them, if anything:</p>
      <Choice type="checkbox" name="hasPhoto" checked={!!form.about.hasPhoto} onChange={(hasPhoto) => set({ about: { ...form.about, hasPhoto } })}>I have their profile photo</Choice>
      {ABOUT.map(([key, label]) => (
        <Field key={key} id={key} label={label}>
          <input id={key} type="text" autoComplete="off" maxLength={key === 'name' ? 60 : 120} value={(form.about[key] as string) ?? ''} onChange={(e) => set({ about: { ...form.about, [key]: e.target.value } })} />
        </Field>
      ))}
      <Button variant="secondary" disabled={busy} onClick={async () => {
        setBusy(true); setError('');
        const about = { ...form.about, business: form.about.business && maskSecrets(form.about.business).text };
        const next: CheckInput = { ...form, about, chatText: chatFrom(input, result), images: [], readText: '', askAI: false };
        try {
          setResult(await api.check(next));
          setDraft({ ...next, images: input.images });
        } catch (e) { setError((e as Error).message); }
        setBusy(false);
      }}>{busy ? 'Checking…' : 'Check again with these details'}</Button>
      <ErrorNote message={error} />
    </details>
  );
}

/**
 * The result, shown inside the chat. A past result from this device has no conversation behind it,
 * so the parts that need one are left out.
 */
export function ResultCard({ result, input, past, onAnother }: { result: CheckResult; input: CheckInput; past?: boolean; onAnother: () => void }) {
  const [sharing, setSharing] = useState(false);
  const [keepChat, setKeepChat] = useState(false);
  const [saved, setSaved] = useState('');
  const [error, setError] = useState('');
  const [pausing, setPausing] = useState(false);

  const top = result.flags.slice(0, 5);
  const rest = result.flags.slice(5);
  const all = [...result.flags, ...result.general];
  const { story } = result;
  const distress = showsDistress(result.messages.filter((m) => m.from === 'me').map((m) => m.text).join(' '));
  const payments = input.payments ?? [];
  const caseData = caseFrom(input, result, keepChat);
  const incomplete = result.level === 'partial' || result.level === 'unchecked';
  const nextStep = !incomplete ? ''
    : result.reason === 'used_up' ? 'Try again tomorrow.'
    : result.reason === 'not_agreed' ? 'For a fuller check, tick the AI box further down.'
    : result.reason === 'unavailable' ? 'Try again a little later.'
    : result.how.read === 'failed' || !result.messages.length ? 'Paste the words of the chat for a fuller check.'
    : 'Paste more of the chat for a fuller check.';
  const why = result.level === 'unchecked' ? '' : whyCommon(all);
  const download = async () => {
    try { await (await import('../lib/pdf')).downloadReport(caseData); setError(''); } catch { setError('I could not make the PDF. Please try again.'); }
  };

  return (
    <article className="result stack-lg" aria-label="Your result">
      <div className="stack">
        <StatusBanner level={result.level} heading="h2" />
        {distress && <CrisisNote />}
        <section className="card" aria-labelledby="understood">
          <h2 id="understood">What I understood</h2>
          <p>{story.summary}</p>
        </section>
        {incomplete && (
          <Note warn>
            {result.soFar && <p><strong>So far: {result.soFar === 'low' ? 'no common warning signs' : 'some things worth checking'}.</strong> I am {result.confidence === 'low' ? 'not at all sure' : 'only partly sure'}, because {result.confidence === 'low' ? 'there is very little to go on' : 'the story is not clear to my rules'}.</p>}
            {result.fallbackReason && <p>The extra AI check did not run: {result.fallbackReason}.</p>}
            <p><strong>Next: </strong>{nextStep}</p>
          </Note>
        )}
        {input.ocrFailed && !result.usedAI && <Note warn><p>Your device could not read one or more of your pictures. Pasting the words gives a fuller check.</p></Note>}
        {result.masked.length > 0 && <Note warn><p>I hid a {result.masked.join(' and a ')} before checking.</p></Note>}
        {result.notes.map((n) => <Note key={n}><p>{n}</p></Note>)}
      </div>

      {result.level !== 'unchecked' && (
        <section className="stack" aria-labelledby="why">
          <h2 id="why">{top.length || result.general.length ? 'What I noticed' : 'What I looked for'}</h2>
          {top.length ? <ul className="stack plain">{top.map((f) => <Reason key={f.id} flag={f} />)}</ul>
            : <p>{result.general.length ? 'I found no warning words in the chat itself. See “Things to keep in mind”.' : 'Requests for gift cards, crypto, secret or urgent payments, frozen-card stories and other common patterns. None showed up.'}</p>}
          {rest.length > 0 && (
            <details>
              <summary>Show {rest.length} more warning {rest.length === 1 ? 'sign' : 'signs'}</summary>
              <ul className="stack plain">{rest.map((f) => <Reason key={f.id} flag={f} />)}</ul>
            </details>
          )}
        </section>
      )}

      {story.timeline.length > 0 && (
        <section className="stack" aria-labelledby="timeline">
          <h2 id="timeline">How the requests changed</h2>
          <ol className="card steps">
            {story.timeline.map((t) => <li key={t.quote}><strong>{t.when}: {t.what}</strong><span>“{t.quote}”</span></li>)}
          </ol>
        </section>
      )}

      {(result.general.length > 0 || story.reassuring.length > 0 || story.unknowns.length > 0) && (
        <section className="stack-sm" aria-labelledby="mind">
          <h2 id="mind">Things to keep in mind</h2>
          <ul>
            {result.general.map((f) => <li key={f.id}><strong>{f.title}.</strong> {f.explain}{f.from.includes('you') && ' (From your answers.)'}</li>)}
            {story.unknowns.map((u) => <li key={u}>Not shown in the chat: {u}</li>)}
            {story.reassuring.map((r) => <li key={r.quote}>{r.point} (“{r.quote}”) This does not prove who they are.</li>)}
          </ul>
        </section>
      )}

      {why && (
        <details className="card">
          <summary>Why this pattern is common</summary>
          <p>{why}</p>
        </details>
      )}

      <section className="stack" aria-labelledby="next">
        <h2 id="next">What to do now</h2>
        <div className="card">
          <ol className="steps">{nextSteps(result.level, all, nextStep, story.amount).map((s) => <li key={s}>{s}</li>)}</ol>
        </div>
      </section>

      <section className="stack" aria-labelledby="ask">
        <h2 id="ask">Questions to ask them</h2>
        <ul className="card">{story.questions.map((q) => <li key={q}>{q}</li>)}</ul>
      </section>

      <HowCard how={result.how} />

      <div className="chips" role="group" aria-label="What would you like to do?">
        <Button variant={result.level === 'stop' ? 'primary' : 'secondary'} onClick={() => setSharing(true)}>Share with someone I trust</Button>
        <Button variant="secondary" onClick={download}>Download my report</Button>
        <Button variant="secondary" aria-expanded={pausing} onClick={() => setPausing(!pausing)}>Pause for 24 hours</Button>
        <ButtonLink variant="secondary" to="/after-loss">I already sent money</ButtonLink>
        <Button variant="secondary" onClick={onAnother}>Check another conversation</Button>
      </div>
      {sharing && <SharePanel data={caseData} />}
      {pausing && <Pause />}
      <ErrorNote message={error} />

      {payments.length > 0 && <Card id="pay" title="Payments so far"><Timeline payments={payments} /></Card>}

      {!past && (
        <div className="stack">
          {result.reason === 'not_agreed' && <AiAgain input={input} result={result} />}
          <ReadBack input={input} result={result} />
          <Details input={input} result={result} />
          <details className="card">
            <summary>Check their details</summary>
            <Research input={input} />
          </details>
          <BankHelper input={input} />
          <details className="card">
            <summary>Save to My cases, to log payments</summary>
            {saved ? <p role="status">Saved. <Link to={`/cases/${saved}`}>Open it to log payments</Link>.</p> : (
              <>
                <Choice type="checkbox" name="keep" checked={keepChat} onChange={setKeepChat}>Also keep the conversation text</Choice>
                <Button variant="secondary" onClick={async () => {
                  try { setSaved((await api.saveCase(caseData)).id); setError(''); } catch (e) { setError((e as Error).message); }
                }}>Save this case</Button>
              </>
            )}
          </details>
        </div>
      )}

      <Note>
        <p><strong>I might be wrong.</strong> This is advice only. I cannot verify who anyone is. An honest person can set off a warning too. These signs are a reason to check, not proof about them.</p>
        {result.level === 'stop' && <p>{CORE_RULE}</p>}
      </Note>
    </article>
  );
}
