import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ASK_FLAGS } from '../../shared/flags';
import { maskSecrets } from '../../shared/mask';
import { FUNDING_LABEL } from '../../shared/payments';
import type { About, CheckInput, Funding, Image } from '../../shared/types';
import { AiConsent } from '../components/AiConsent';
import { Button, Choice, ErrorNote, Field, Loading, Note, StepIndicator, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { MAX_IMAGES, toImages, UNREADABLE } from '../lib/files';
import { readPictures } from '../lib/ocr';
import { useApp } from '../lib/state';

const STEPS = ['platform', 'chat', 'about', 'met', 'talking', 'moved', 'asks', 'funding'] as const;
const PLATFORMS = ['Facebook', 'Instagram', 'WhatsApp', 'Dating app', 'X', 'Telegram', 'Text message', 'Other'];
const HELP: Partial<Record<string, string>> = {
  name: 'A first name or nickname is enough.',
  username: 'Copy it from their profile page.',
  phone: 'Include the country code if you can, such as +44.',
  email: 'As it appears on their messages.',
  website: 'Any link to a shop, bank or trading site.',
  wallet: 'The long code they asked you to send crypto to.',
  business: 'An employer, bank, charity or trading firm.',
};
const ABOUT: [keyof About & string, string, string?][] = [
  ['name', 'Name they use'], ['username', 'Profile link or username'], ['phone', 'Their phone number'], ['email', 'Their email address'],
  ['website', 'A website they sent you'], ['wallet', 'A crypto wallet address'], ['business', 'A company or organisation they mention'],
];

/** Hide secrets in the browser, before anything leaves the device. */
const maskDraft = ({ readText = '', ...d }: CheckInput): CheckInput => ({
  ...d,
  // Typed words and the words read from screenshots are checked together.
  chatText: maskSecrets([d.chatText, readText].filter((t) => t.trim()).join('\n')).text,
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
  const [dragged, setDragged] = useState<number | null>(null);
  const secrets = maskSecrets(`${draft.chatText}\n${draft.readText ?? ''}`).found;
  const pictures = draft.images?.length ?? 0;
  const ai = status.data?.ai;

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
    const fresh = added.slice(draft.images?.length ?? 0);
    set({ images: added, fromPictures: added.length > 0 });
    setError(problem);
    if (fresh.length) {
      // Always read on the device too: it is the safety net when the AI cannot run.
      const texts = await readPictures(fresh);
      fresh.forEach((image, i) => (image.read = texts[i]));
      keep([...added]);
    }
    setReading(false);
  }

  /** The words box always follows the pictures, in their order. */
  function keep(images: Image[]) {
    set({
      images,
      readText: images.map((i) => i.read).filter(Boolean).join('\n'),
      ocrFailed: images.some((i) => i.read === ''),
      fromPictures: images.length > 0,
      ...(images.length ? {} : { imageConsent: false }),
    });
  }

  function move(from: number, to: number) {
    const images = [...(draft.images ?? [])];
    if (to < 0 || to >= images.length || from === to) return;
    images.splice(to, 0, ...images.splice(from, 1));
    keep(images);
  }

  async function next(e: FormEvent) {
    e.preventDefault();
    if (step < STEPS.length - 1) return go(step + 1);
    setBusy(true);
    setError('');
    try {
      const input = maskDraft(draft);
      // The pictures themselves leave the device only with the tick.
      const send = !!draft.imageConsent && pictures > 0 && ai?.state === 'ready';
      const images = (input.images ?? []).map(({ mediaType, data }) => ({ mediaType, data }));
      const result = await api.check({ ...input, images, imageConsent: send, aiConsent: pictures ? send : input.aiConsent });
      setDraft({ ...input, images: [], imageConsent: false, aiConsent: pictures ? send : input.aiConsent });
      setResult(result);
      navigate('/result');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  if (busy) return <Loading text="Taking a careful look. This can take up to a minute." />;

  const radios = (name: string, options: [string, string][], value: string | undefined, pick: (v: string) => void) => (
    <div className={options.length > 4 ? 'choices two' : 'choices'}>
      {options.map(([v, label]) => <Choice key={v} type="radio" name={name} checked={value === v} onChange={() => pick(v)}>{label}</Choice>)}
    </div>
  );

  const title = (text: string) => <legend><h1 ref={heading} tabIndex={-1}>{text}</h1></legend>;

  return (
    <form onSubmit={next} className="stack-lg" noValidate>
      {helper && <Note><p>You are helping someone. Ask them before you type or paste anything, and let them decide what is shared.</p></Note>}
      <StepIndicator step={step + 1} total={STEPS.length} />

      {id === 'platform' && (
        <fieldset className="stack">{title('Where did you meet them?')}
          <p className="muted">Choose the place where you first got talking.</p>
          {radios('platform', PLATFORMS.map((p) => [p, p]), draft.platform, (v) => set({ platform: v }))}
        </fieldset>
      )}

      {id === 'chat' && (
        <fieldset className="stack">{title('Add your conversation')}
          <p className="muted">Copy and paste the messages, or add screenshots. I never ask to sign in to your social accounts.</p>
          <Field id="shots" label="Add screenshots (up to 6)" help="A screenshot is the best evidence. Add them in order, oldest first.">
            <input id="shots" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple disabled={reading} onChange={(e) => void addImages(e.target)} />
          </Field>
          {reading && <p role="status">Reading your picture on your phone. This can take a minute…</p>}
          {pictures > 0 && (
            <ol className="row plain">
              {draft.images!.map((img, i) => (
                <li key={img.data.slice(-40) + i} className="stack-sm" draggable={!reading}
                  onDragStart={() => setDragged(i)} onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => { e.preventDefault(); if (dragged !== null) move(dragged, i); setDragged(null); }}>
                  <img className="thumb" src={`data:${img.mediaType};base64,${img.data}`} alt={`Screenshot ${i + 1}`} />
                  {pictures > 1 && (
                    <span className="row">
                      <Button variant="text" disabled={reading || i === 0} onClick={() => move(i, i - 1)}>Earlier<span className="sr-only">: screenshot {i + 1}</span></Button>
                      <Button variant="text" disabled={reading || i === pictures - 1} onClick={() => move(i, i + 1)}>Later<span className="sr-only">: screenshot {i + 1}</span></Button>
                    </span>
                  )}
                  <Button variant="text" disabled={reading} onClick={() => keep(draft.images!.filter((_, n) => n !== i))}>Remove<span className="sr-only"> screenshot {i + 1}</span></Button>
                </li>
              ))}
            </ol>
          )}
          {pictures > 0 && ai && (ai.state === 'ready' ? (
            <div className="card">
              <Choice type="checkbox" name="imageConsent" checked={!!draft.imageConsent} onChange={(imageConsent) => set({ imageConsent })}>
                Let Google’s free Gemini AI read my screenshot so the check is more accurate. Google may use free-tier content to improve its products. Cover names, bank details and passwords first if you can. (18 or over)
              </Choice>
              <p><strong>AI checks left today: {ai.left} of {ai.limit}</strong></p>
            </div>
          ) : (
            <Note warn><p><strong>AI checks left today: {ai.left} of {ai.limit}.</strong> {ai.state === 'region' ? 'The AI is not available in your country (UK, EU, Switzerland).' : ai.state === 'used_up' ? 'You have used today’s AI checks.' : ai.state === 'busy_today' ? 'The AI is busy today.' : 'The AI is temporarily unavailable.'} Your device will read the screenshot instead. Pasting the words gives a fuller check.</p></Note>
          ))}
          {!!draft.readText && (
            <Field id="read" label="Here is what I read" help="Read on your device. Fix anything I got wrong. Card and bank numbers are hidden.">
              <textarea id="read" value={draft.readText} maxLength={20000} onChange={(e) => set({ readText: e.target.value })} />
            </Field>
          )}
          {draft.ocrFailed && !reading && <Note warn><p>Your device could not read {pictures > 1 ? 'every picture' : 'the picture'}. Tick the box above for the AI to read it, or paste the words below.</p></Note>}
          <Field id="chat" label="Or paste the messages" help="Put each message on its own line, with the name first if you can.">
            <textarea id="chat" value={draft.chatText} maxLength={40000} onChange={(e) => set({ chatText: e.target.value })} placeholder={'Sam: Hello, how are you?\nMe: I am well, thank you.'} />
          </Field>
          {secrets.length > 0 && <Note warn role="status"><p>I spotted a {secrets.join(' and a ')}. I will hide it before anything is sent. Please never share these with anyone.</p></Note>}
        </fieldset>
      )}

      {id === 'about' && (
        <fieldset className="stack">{title('What do you know about them?')}
          <p className="muted">All of these are optional. Skip anything you do not have.</p>
          {ABOUT.map(([key, label]) => {
            const value = (draft.about[key] as string) ?? '';
            return (
              <Field key={key} id={key} label={label} help={HELP[key]}
                problem={key === 'email' && value.length > 3 && !value.includes('@') ? 'An email address usually has an @ in it. You can carry on if this is all you have.' : undefined}>
                <input id={key} type="text" autoComplete="off" maxLength={key === 'name' ? 60 : 120} value={value} onChange={(e) => set({ about: { ...draft.about, [key]: e.target.value } })} />
              </Field>
            );
          })}
          <Field id="photo" label="A screenshot of their profile photo" help="The photo stays on your device. I will show you how to search for it yourself.">
            <input id="photo" type="file" accept="image/*" onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setPhoto(URL.createObjectURL(file));
              set({ about: { ...draft.about, hasPhoto: true } });
            }} />
            {photo && <img className="thumb" src={photo} alt="Their profile photo" onError={() => setPhoto('')} />}
          </Field>
        </fieldset>
      )}

      {id === 'met' && (
        <fieldset className="stack">{title('Have you met them in person?')}
          {radios('met', [['yes', 'Yes, face to face'], ['no', 'No, not yet']], draft.facts.metInPerson, (v) => setFact({ metInPerson: v as 'yes' | 'no' }))}
          <Note><p>A video call does not count. Face-swap tools can fake a live call.</p></Note>
        </fieldset>
      )}

      {id === 'talking' && (
        <fieldset className="stack">{title('How long have you been talking?')}
          {radios('talking', [['days', 'A few days'], ['weeks', 'A few weeks'], ['months', 'A few months'], ['year', 'A year or more']], draft.facts.talkingFor, (v) => setFact({ talkingFor: v as 'days' }))}
        </fieldset>
      )}

      {id === 'moved' && (
        <fieldset className="stack">{title('Did the chat move to another app early on?')}
          {radios('moved', [['yes', 'Yes'], ['no', 'No'], ['unsure', 'I’m not sure']], draft.facts.movedApps, (v) => setFact({ movedApps: v as 'yes' }))}
        </fieldset>
      )}

      {id === 'asks' && (
        <fieldset className="stack">{title('What are they asking for?')}
          <p className="muted">Tick everything that fits, even if it only came up once. You can tick nothing.</p>
          <div className="choices">
          {ASK_FLAGS.map((f) => (
            <Choice key={f.id} type="checkbox" name="asks" checked={draft.asks.includes(f.id)} onChange={(on) => setDraft((d) => ({ ...d, asks: toggle(d.asks, f.id, on) }))}>{f.ask}</Choice>
          ))}
          </div>
        </fieldset>
      )}

      {id === 'funding' && (
        <fieldset className="stack">{title('Where would the money come from?')}
          <p className="muted">Tick all that apply, or none.</p>
          <div className="choices two">
          {(Object.entries(FUNDING_LABEL) as [Funding, string][]).map(([v, label]) => (
            <Choice key={v} type="checkbox" name="funding" checked={draft.funding.includes(v)} onChange={(on) => setDraft((d) => ({ ...d, funding: toggle(d.funding, v, on) }))}>{label}</Choice>
          ))}
          </div>
        </fieldset>
      )}

      {id === 'funding' && (pictures > 0
        ? <Note><p>{draft.imageConsent ? 'The AI will read your screenshot.' : 'Your screenshot stays on your device; the AI is not ticked.'}{ai && ` AI checks left today: ${ai.left} of ${ai.limit}.`}</p></Note>
        : <AiConsent status={ai} checked={!!draft.aiConsent} onChange={(aiConsent) => set({ aiConsent })} />)}

      <ErrorNote message={error} />
      <div className="actions">
        <Button variant="secondary" onClick={() => (step ? go(step - 1) : navigate('/'))}>Back</Button>
        <Button type="submit" disabled={reading}>{step === STEPS.length - 1 ? 'Show me the result' : 'Next'}</Button>
      </div>
    </form>
  );
}
