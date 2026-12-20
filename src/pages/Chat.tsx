// The check as a guided conversation. The guide follows fixed steps; it is not a chatbot, and
// nothing typed here reaches the AI except the conversation the user asks to have checked.
import { ArrowUp, Plus } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { answer, looksLikeQuestion } from '../../shared/answer';
import { howSteps } from '../../shared/how';
import { maskSecrets } from '../../shared/mask';
import { DEMO, SAMPLES, type Sample } from '../../shared/samples';
import type { CheckInput, Image } from '../../shared/types';
import { Art } from '../components/Art';
import { LogoIcon } from '../components/Logo';
import { ResultCard } from '../components/ResultCard';
import { Button, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { MAX_IMAGES, toImages, UNREADABLE } from '../lib/files';
import { addHistory, removeHistory } from '../lib/history';
import { readPictures } from '../lib/ocr';
import { emptyDraft, useApp } from '../lib/state';
import { BUILD } from '../lib/version';

const RUNNING = 'sl-running';
const GREETING = 'Hi, I’m Second Look. Send me a screenshot of the conversation you’re unsure about, and I’ll take a calm second look. Nothing is sent anywhere until you say so.';

/** Hide secrets in the browser, before anything leaves the device. */
const maskDraft = ({ readText = '', ...d }: CheckInput): CheckInput => ({
  ...d,
  // Typed words and the words read from screenshots are checked together.
  chatText: maskSecrets([d.chatText, readText].filter((t) => t.trim()).join('\n')).text,
  about: { ...d.about, business: d.about.business && maskSecrets(d.about.business).text },
});

const Guide = ({ children, avatar, wide }: { children: ReactNode; avatar?: boolean; wide?: boolean }) => (
  <div className={wide ? 'turn guide wide' : 'turn guide'}>
    <span className="avatar">{avatar && <LogoIcon size={40} />}</span>
    <div className={wide ? 'card-turn' : 'bubble'}><span className="sr-only">Second Look: </span>{children}</div>
  </div>
);
const Mine = ({ children }: { children: ReactNode }) => (
  <div className="turn me"><div className="bubble"><span className="sr-only">You: </span>{children}</div></div>
);

export function Chat() {
  const { draft, setDraft, result, setResult, reset, helper, chat, setChat } = useApp();
  const status = useLoad(api.status);
  const ai = result?.ai ?? status.data?.ai;
  const [text, setText] = useState('');
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState('');
  const [samples, setSamples] = useState(false);
  const [interrupted] = useState(() => sessionStorage.getItem(RUNNING) === '1' && !chat.busy);
  const [params, setParams] = useSearchParams();
  const box = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const running = useRef(false);

  const images = draft.images ?? [];
  const pictures = images.length;
  const added = pictures > 0 || !!draft.chatText.trim();
  const readable = !!`${draft.chatText}${draft.readText ?? ''}`.trim();
  const secrets = maskSecrets(`${draft.chatText}\n${draft.readText ?? ''}`).found;
  const waiting = added && !result && !chat.busy && !reading;

  useEffect(() => {
    try { localStorage.setItem('sl-seen', 'yes'); } catch { /* private browsing */ }
    sessionStorage.removeItem(RUNNING);
    // A link such as /check?sample=daniel opens that example.
    const s = [...SAMPLES, DEMO].find((x) => x.id === params.get('sample'));
    if (s) { setParams({}, { replace: true }); void openSample(s); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // New bubbles scroll into view; a result is shown from its top.
  const stage = `${added}-${pictures}-${reading}-${!!chat.busy}-${!!result}-${chat.asked.length}-${chat.error}`;
  useEffect(() => {
    if (!added && !chat.asked.length) return;
    const top = !!result && !chat.asked.length;
    (top ? document.querySelector('.result') : end.current)?.scrollIntoView?.({ block: top ? 'start' : 'end' });
  }, [stage]); // eslint-disable-line react-hooks/exhaustive-deps

  // Each result is kept on this device as a history item; checking again replaces it.
  useEffect(() => {
    if (!result || chat.sample || chat.saved === result) return;
    if (chat.historyId) removeHistory(chat.historyId);
    const historyId = addHistory(result, draft.about.name, draft.platform);
    setChat((c) => ({ ...c, historyId, saved: result }));
  }, [result]); // eslint-disable-line react-hooks/exhaustive-deps

  const startOver = () => { reset(); setText(''); setProblem(''); setSamples(false); window.scrollTo(0, 0); };

  async function addImages(input: HTMLInputElement) {
    const files = [...(input.files ?? [])];
    if (!files.length) return;
    // A new screenshot after a result starts a new check.
    const before = result ? [] : images;
    if (result) reset();
    const next = [...before];
    let issue = '';
    setReading(true);
    // One at a time: phones run short of memory decoding several large pictures together.
    for (const f of files) {
      if (next.length >= MAX_IMAGES) { issue = `I can take up to ${MAX_IMAGES} pictures. I kept the first ones.`; break; }
      try {
        next.push(...(await toImages(f, MAX_IMAGES - next.length)));
      } catch (e) {
        issue = e instanceof Error && e.name !== 'TypeError' && e.message ? e.message : UNREADABLE;
      }
    }
    input.value = ''; // only after reading: clearing it sooner can lose the file on Android
    const fresh = next.slice(before.length);
    keep(next);
    setProblem(issue);
    if (fresh.length) {
      // Always read on the device too: it is the safety net when the AI cannot run.
      const read = await readPictures(fresh);
      fresh.forEach((image, i) => Object.assign(image, { read: read[i].text, low: read[i].low }));
      keep([...next]);
    }
    setReading(false);
  }

  /** The words box always follows the pictures, in their order. */
  function keep(next: Image[]) {
    setDraft((d) => ({
      ...d,
      images: next,
      readText: next.map((i) => i.read).filter(Boolean).join('\n'),
      ocrFailed: next.some((i) => i.read === ''),
      lowRead: next.some((i) => i.low),
      fromPictures: next.length > 0,
    }));
  }

  function move(from: number, to: number) {
    const next = [...images];
    next.splice(to, 0, ...next.splice(from, 1));
    keep(next);
  }

  async function run(agree: boolean) {
    if (running.current) return; // a double tap must not check twice
    running.current = true;
    setChat((c) => ({ ...c, busy: { agree }, error: '', asked: [] }));
    sessionStorage.setItem(RUNNING, '1');
    try {
      const input = maskDraft(draft);
      const send = agree && pictures > 0;
      // The pictures leave the device only after a yes.
      const sent = send ? images.map(({ mediaType, data }) => ({ mediaType, data })) : [];
      const found = await api.check({ ...input, images: sent, imageConsent: send, aiConsent: agree });
      setDraft({ ...input, images, imageConsent: false, aiConsent: agree });
      setResult(found);
      setChat((c) => ({ ...c, busy: null }));
    } catch (e) {
      setChat((c) => ({ ...c, busy: null, error: (e as Error).message }));
    } finally {
      running.current = false;
      sessionStorage.removeItem(RUNNING);
    }
  }

  /** The words of a chat have arrived. After a result, they start a new check. */
  function addText(value: string) {
    if (result) reset();
    setDraft((d) => ({ ...d, chatText: [d.chatText, value].filter(Boolean).join('\n') }));
  }

  const ask = (q: string, a: string[], mayBeChat?: boolean) => setChat((c) => ({ ...c, asked: [...c.asked, { q, a, mayBeChat }] }));

  function send(e?: FormEvent | { preventDefault: () => void }) {
    e?.preventDefault();
    const value = text.trim();
    if (!value || chat.busy || reading) return;
    setText('');
    setProblem('');
    if (looksLikeQuestion(value)) return ask(value, answer(value, result), true);
    if (value.length < 12) return ask(value, ['That is too short for me to check. Paste more of the conversation, or add a screenshot.']);
    addText(value);
  }

  async function openSample(s: Sample) {
    reset();
    setSamples(false);
    const input = { ...emptyDraft(), ...s.input };
    setDraft(input);
    setChat((c) => ({ ...c, sample: s.title, busy: { agree: false } }));
    try {
      setResult(await (s.id === DEMO.id ? api.demo() : api.check(input)));
      setChat((c) => ({ ...c, busy: null }));
    } catch (e) {
      setChat((c) => ({ ...c, busy: null, error: (e as Error).message }));
    }
  }

  const left = ai && `AI checks left today: ${ai.left} of ${ai.limit}`;
  const whyNot = !ai ? '' : ai.state === 'region' ? 'The AI is not available in your country (UK, EU, Switzerland).' : ai.state === 'used_up' ? 'You have used today’s AI checks.' : ai.state === 'busy_today' ? 'The AI is busy today.' : ai.state === 'off' ? 'The AI is not available right now.' : '';
  // Text needs no question when the AI cannot be offered.
  const autoRun = waiting && !pictures && !chat.error && (!!status.error || (!!ai && ai.state !== 'ready'));
  useEffect(() => { if (autoRun) void run(false); }, [autoRun]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="chatpage">
      <h1 className="sr-only">Check a conversation</h1>
      <div className="thread">
        <Guide avatar>
          <p>{GREETING}</p>
          {!added && !result && !chat.busy && (
            <>
              <Art />
              <div className="chips">
                <Button onClick={() => file.current?.click()}>Upload a screenshot</Button>
                <Button variant="secondary" onClick={() => box.current?.focus()}>Paste the chat text</Button>
                <Button variant="secondary" aria-expanded={samples} onClick={() => setSamples(!samples)}>Try a fictional example</Button>
              </div>
            </>
          )}
        </Guide>
        {helper && <Guide><p>You are helping someone. Ask them before you add anything, and let them decide what is shared.</p></Guide>}
        {interrupted && !added && !result && <Guide><p>The page was reloaded before your last check finished. Please add the chat again.</p></Guide>}
        {samples && !added && !result && (
          <Guide>
            <p>These people and messages are made up.</p>
            <div className="chips">{[...SAMPLES, DEMO].map((s) => <Button key={s.id} variant="secondary" onClick={() => void openSample(s)}>{s.title}</Button>)}</div>
          </Guide>
        )}

        {chat.sample && <Mine><p>Fictional example: {chat.sample}</p></Mine>}
        {!chat.sample && added && (
          <Mine>
            {pictures > 0 && (
              <ol className="shots plain">
                {images.map((img, i) => (
                  <li key={img.data.slice(-40) + i}>
                    <img className="thumb" src={`data:${img.mediaType};base64,${img.data}`} alt={`Screenshot ${i + 1}`} />
                    {waiting && (
                      <span className="row">
                        {i > 0 && <Button variant="text" onClick={() => move(i, i - 1)}>Earlier<span className="sr-only">: screenshot {i + 1}</span></Button>}
                        {i < pictures - 1 && <Button variant="text" onClick={() => move(i, i + 1)}>Later<span className="sr-only">: screenshot {i + 1}</span></Button>}
                        <Button variant="text" onClick={() => keep(images.filter((_, n) => n !== i))}>Remove<span className="sr-only"> screenshot {i + 1}</span></Button>
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            )}
            {!pictures && <p className="pasted">{draft.chatText}</p>}
          </Mine>
        )}

        {reading && <Guide><p role="status">Reading your screenshot…</p></Guide>}
        {problem && <Guide><p role="alert">{problem}</p></Guide>}
        {secrets.length > 0 && !result && <Guide><p role="status">I spotted a {secrets.join(' and a ')}. I will hide it in the words before they are sent. Please never share these with anyone.</p></Guide>}

        {waiting && pictures > 0 && (
          <Guide>
            {ai?.state === 'ready' ? (
              <>
                <p><strong>Shall Google’s free Gemini AI read your screenshot?</strong> It makes the check more accurate.</p>
                <p className="muted">Google may use free-tier content to improve its products. Cover names, bank details and passwords first if you can. For people 18 or over.</p>
                <p><strong>{left}</strong></p>
                <div className="chips">
                  <Button onClick={() => void run(true)}>Yes, let the AI read it</Button>
                  <Button variant="secondary" disabled={!readable} onClick={() => void run(false)}>No, use my device only</Button>
                </div>
              </>
            ) : (
              <>
                <p>{whyNot || (status.error ? 'I could not check whether the AI is available.' : 'Checking whether the AI is available…')} Your device reads the screenshot instead. Pasting the words gives a fuller check.</p>
                {ai && <p><strong>{left}</strong></p>}
                <div className="chips"><Button disabled={!readable} onClick={() => void run(false)}>Check it on my device</Button></div>
              </>
            )}
            {draft.ocrFailed && !reading && (
              <>
                <p role="status">I could not read {images.length > 1 ? 'one of your screenshots' : 'your screenshot'} on this device. Try a sharper, uncropped one, or paste the words{ai?.state === 'ready' ? ', or let the AI read the picture' : ''}.</p>
                <div className="chips">
                  <Button variant="secondary" onClick={() => { keep(images.filter((i) => i.read !== '')); file.current?.click(); }}>Try another screenshot</Button>
                  <Button variant="secondary" onClick={() => box.current?.focus()}>Paste the chat text</Button>
                </div>
              </>
            )}
            {!!draft.readText && (
              <details open={ai?.state !== 'ready'}>
                <summary>Here is what I read</summary>
                <label className="sr-only" htmlFor="read">What I read on your device. Fix anything I got wrong.</label>
                <textarea id="read" value={draft.readText} maxLength={20000} onChange={(e) => setDraft((d) => ({ ...d, readText: e.target.value }))} />
              </details>
            )}
          </Guide>
        )}

        {waiting && !pictures && ai?.state === 'ready' && (
          <Guide>
            <p><strong>If my own rules are not sure, may I ask Google’s free Gemini AI?</strong></p>
            <p className="muted">Names, emails and phone numbers I can find are removed first. Google may use free-tier content to improve its products. For people 18 or over.</p>
            <p><strong>{left}</strong></p>
            <div className="chips">
              <Button onClick={() => void run(true)}>Yes, ask the AI if needed</Button>
              <Button variant="secondary" onClick={() => void run(false)}>No, use your rules only</Button>
            </div>
          </Guide>
        )}

        {chat.busy && (
          <>
            <Guide><p role="status">{pictures ? (chat.busy.agree ? 'Reading your screenshot…' : 'Your screenshot was read on your device.') : 'Your words are ready.'}</p></Guide>
            <Guide><p role="status">Running our scam-pattern checks…</p></Guide>
            <Guide><p role="status">{chat.busy.agree ? 'Asking the AI for a second look. This can take up to a minute, please stay on this page.' : whyNot || 'Using my own rules only, as nothing has been sent to the AI.'}</p></Guide>
          </>
        )}
        {chat.error && !chat.busy && (
          <Guide>
            <p role="alert">{chat.error}</p>
            <div className="chips"><Button onClick={() => void run(!!draft.aiConsent)}>Try again</Button></div>
          </Guide>
        )}

        {result && !chat.busy && (
          <>
            {howSteps(result.how).map((s) => <Guide key={s.key}><p>{s.title}: {s.text}.</p></Guide>)}
            <Guide wide><ResultCard result={result} input={draft} onAnother={startOver} /></Guide>
          </>
        )}

        {chat.asked.map((x, i) => (
          <div className="stack-sm" key={i}>
            <Mine><p>{x.q}</p></Mine>
            <Guide>
              {x.a.map((line) => <p key={line}>{line}</p>)}
              {x.mayBeChat && <div className="chips"><Button variant="text" onClick={() => { setChat((c) => ({ ...c, asked: [] })); addText(x.q); }}>That was part of the chat: check it</Button></div>}
            </Guide>
          </div>
        ))}
        <div ref={end} />
      </div>

      <div className="composer">
        <form className="bar" onSubmit={send}>
          <input ref={file} id="shots" hidden type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple disabled={reading || !!chat.busy} onChange={(e) => void addImages(e.target)} />
          <button type="button" className="round plus" aria-label="Add screenshots (up to 6)" disabled={reading || !!chat.busy} onClick={() => file.current?.click()}><Plus size={26} aria-hidden="true" /></button>
          <textarea ref={box} rows={1} aria-label="Paste the chat or type a question" placeholder="Paste the chat or type a question" value={text} maxLength={40000}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia?.('(pointer: fine)').matches) send(e); }} />
          <button type="submit" className="round send" aria-label="Send" disabled={!text.trim() || !!chat.busy || reading}><ArrowUp size={26} aria-hidden="true" /></button>
        </form>
        <p className="pills"><span className="tag">Advice only. {BUILD}</span></p>
      </div>
    </div>
  );
}
