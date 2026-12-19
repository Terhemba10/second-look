import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ASK_FLAGS } from '../../shared/flags';
import { maskSecrets } from '../../shared/mask';
import { FUNDING_LABEL } from '../../shared/payments';
import type { About, CheckInput, Funding } from '../../shared/types';
import { AiConsent } from '../components/AiConsent';
import { Choice, ErrorNote, Loading, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { MAX_IMAGES, toImages, UNREADABLE } from '../lib/files';
import { useApp } from '../lib/state';

const STEPS = ['platform', 'chat', 'about', 'met', 'talking', 'moved', 'asks', 'funding'] as const;
const PLATFORMS = ['Facebook', 'Instagram', 'WhatsApp', 'Dating app', 'X', 'Telegram', 'Text message', 'Other'];
const ABOUT: [keyof About & string, string, string?][] = [
  ['name', 'Name they use'], ['username', 'Profile link or username'], ['phone', 'Their phone number'], ['email', 'Their email address'],
  ['website', 'A website they sent you'], ['wallet', 'A crypto wallet address'], ['business', 'A company or organisation they mention'],
];

/** Hide secrets in the browser, before anything leaves the device. */
const maskDraft = (d: CheckInput): CheckInput => ({
  ...d,
  chatText: maskSecrets(d.chatText).text,
  about: { ...d.about, business: d.about.business && maskSecrets(d.about.business).text },
});

export function Check() {
  const { draft, setDraft, setResult, helper } = useApp();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [photo, setPhoto] = useState('');
  const navigate = useNavigate();
  const status = useLoad(api.status);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const id = STEPS[step];
  const secrets = maskSecrets(draft.chatText).found;

  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);

  const set = (patch: Partial<CheckInput>) => setDraft((d) => ({ ...d, ...patch }));
  const setFact = (patch: CheckInput['facts']) => setDraft((d) => ({ ...d, facts: { ...d.facts, ...patch } }));
  const toggle = <T,>(list: T[], item: T, on: boolean) => (on ? [...list, item] : list.filter((x) => x !== item));
  const go = (n: number) => { moved.current = true; setError(''); setStep(n); window.scrollTo(0, 0); };

  async function addImages(input: HTMLInputElement) {
    const files = [...(input.files ?? [])];
    const added = [...(draft.images ?? [])];
    let problem = '';
    setReading(true);
    // One at a time: phones run short of memory decoding several large pictures together.
    for (const file of files) {
      if (added.length >= MAX_IMAGES) {
        problem = `I can take up to ${MAX_IMAGES} pictures. I kept the first ones.`;
        break;
      }
      try {
        added.push(...(await toImages(file, MAX_IMAGES - added.length)));
      } catch (e) {
        problem = e instanceof Error && e.name !== 'TypeError' && e.message ? e.message : UNREADABLE;
      }
    }
    input.value = ''; // only after reading: clearing it sooner can lose the file on Android
    set({ images: added });
    setError(problem);
    setReading(false);
  }

  async function next(e: FormEvent) {
    e.preventDefault();
    if (step < STEPS.length - 1) return go(step + 1);
    setBusy(true);
    setError('');
    try {
      const input = maskDraft(draft);
      const result = await api.check(input);
      setDraft({ ...input, images: [] });
      setResult(result);
      navigate('/result');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (busy) return <Loading text="Taking a careful look. This can take up to a minute." />;

  const radios = (name: string, options: [string, string][], value: string | undefined, pick: (v: string) => void) =>
    options.map(([v, label]) => <Choice key={v} type="radio" name={name} checked={value === v} onChange={() => pick(v)}>{label}</Choice>);

  const title = (text: string) => <legend><h1 ref={heading} tabIndex={-1}>{text}</h1></legend>;

  return (
    <form onSubmit={next} className="stack">
      {helper && <p className="note">You are helping someone. Ask them before you type or paste anything, and let them decide what is shared.</p>}
      <div>
        <p className="small muted">Step {step + 1} of {STEPS.length}</p>
        <progress max={STEPS.length} value={step + 1} aria-label={`Step ${step + 1} of ${STEPS.length}`} />
      </div>

      {id === 'platform' && (
        <fieldset>{title('Where did you meet them?')}
          {radios('platform', PLATFORMS.map((p) => [p, p]), draft.platform, (v) => set({ platform: v }))}
        </fieldset>
      )}

      {id === 'chat' && (
        <fieldset>{title('Add your conversation')}
          <p>Copy and paste the messages, or add screenshots. I never ask to sign in to your social accounts.</p>
          <label className="field" htmlFor="chat">Paste the messages</label>
          <textarea id="chat" value={draft.chatText} maxLength={40000} onChange={(e) => set({ chatText: e.target.value })} placeholder={'Sam: Hello, how are you?\nMe: I am well, thank you.'} />
          {secrets.length > 0 && <p className="note warn" role="status">I spotted a {secrets.join(' and a ')}. I will hide it before anything is sent. Please never share these with anyone.</p>}
          <label className="field" htmlFor="shots" style={{ marginTop: '1rem' }}>Or add screenshots (up to 4)</label>
          <input id="shots" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple disabled={reading} onChange={(e) => void addImages(e.target)} />
          {reading && <p role="status">Opening your picture…</p>}
          <p className="small muted">I cannot hide details inside a picture, so please cover any card or bank numbers first.</p>
          {(draft.images?.length ?? 0) > 0 && (
            <ul className="row" style={{ listStyle: 'none', padding: 0 }}>
              {draft.images!.map((img, i) => (
                <li key={i}>
                  <img src={`data:${img.mediaType};base64,${img.data}`} alt={`Screenshot ${i + 1}`} style={{ height: 110, display: 'block' }} />
                  <button type="button" className="btn quiet" onClick={() => set({ images: draft.images!.filter((_, n) => n !== i) })}>Remove<span className="sr-only"> screenshot {i + 1}</span></button>
                </li>
              ))}
            </ul>
          )}
        </fieldset>
      )}

      {id === 'about' && (
        <fieldset>{title('What do you know about them?')}
          <p>All of these are optional. Skip anything you do not have.</p>
          <div className="stack">
            {ABOUT.map(([key, label]) => (
              <div key={key}>
                <label className="field" htmlFor={key}>{label}</label>
                <input id={key} type="text" autoComplete="off" maxLength={key === 'name' ? 60 : 120} value={(draft.about[key] as string) ?? ''} onChange={(e) => set({ about: { ...draft.about, [key]: e.target.value } })} />
              </div>
            ))}
            <div>
              <label className="field" htmlFor="photo">A screenshot of their profile photo</label>
              <input id="photo" type="file" accept="image/*" onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setPhoto(URL.createObjectURL(file));
                set({ about: { ...draft.about, hasPhoto: true } });
              }} />
              {photo && <img src={photo} alt="Their profile photo" style={{ height: 110 }} />}
              <p className="small muted">The photo stays on your device. I will show you how to search for it yourself.</p>
            </div>
          </div>
        </fieldset>
      )}

      {id === 'met' && (
        <fieldset>{title('Have you met them in person?')}
          {radios('met', [['yes', 'Yes, face to face'], ['no', 'No, not yet']], draft.facts.metInPerson, (v) => setFact({ metInPerson: v as 'yes' | 'no' }))}
          <p className="note">A video call does not count. Face-swap tools can fake a live call.</p>
        </fieldset>
      )}

      {id === 'talking' && (
        <fieldset>{title('How long have you been talking?')}
          {radios('talking', [['days', 'A few days'], ['weeks', 'A few weeks'], ['months', 'A few months'], ['year', 'A year or more']], draft.facts.talkingFor, (v) => setFact({ talkingFor: v as 'days' }))}
        </fieldset>
      )}

      {id === 'moved' && (
        <fieldset>{title('Did the chat move to another app early on?')}
          {radios('moved', [['yes', 'Yes'], ['no', 'No'], ['unsure', 'I’m not sure']], draft.facts.movedApps, (v) => setFact({ movedApps: v as 'yes' }))}
        </fieldset>
      )}

      {id === 'asks' && (
        <fieldset>{title('What are they asking for?')}
          <p>Tick everything that fits, even if it only came up once. You can tick nothing.</p>
          {ASK_FLAGS.map((f) => (
            <Choice key={f.id} type="checkbox" name="asks" checked={draft.asks.includes(f.id)} onChange={(on) => setDraft((d) => ({ ...d, asks: toggle(d.asks, f.id, on) }))}>{f.ask}</Choice>
          ))}
        </fieldset>
      )}

      {id === 'funding' && (
        <fieldset>{title('Where would the money come from?')}
          <p>Tick all that apply, or none.</p>
          {(Object.entries(FUNDING_LABEL) as [Funding, string][]).map(([v, label]) => (
            <Choice key={v} type="checkbox" name="funding" checked={draft.funding.includes(v)} onChange={(on) => setDraft((d) => ({ ...d, funding: toggle(d.funding, v, on) }))}>{label}</Choice>
          ))}
        </fieldset>
      )}

      {id === 'funding' && <AiConsent status={status.data?.ai} checked={!!draft.aiConsent} onChange={(aiConsent) => set({ aiConsent })} />}

      <ErrorNote message={error} />
      <div className="row spread">
        <button type="button" className="btn ghost" onClick={() => (step ? go(step - 1) : navigate('/'))}>Back</button>
        <button type="submit" className="btn" disabled={reading}>{step === STEPS.length - 1 ? 'Show me the result' : 'Next'}</button>
      </div>
    </form>
  );
}
