import { useState } from 'react';
import type { AiStatus, CheckInput, CheckResult } from '../../shared/types';
import { api } from '../lib/api';
import { useApp } from '../lib/state';
import { Button, ErrorNote } from './ui';

/** Why the button is not offered, in plain words. */
export function aiUnavailable(ai: AiStatus | undefined): string {
  if (!ai) return 'I could not check whether the AI is available. Reload the page to try again.';
  if (ai.state === 'region') return 'The AI second look is not available in your country (UK, EU and Switzerland), because Google’s free service cannot be offered there.';
  if (ai.state === 'used_up') return `You have used all ${ai.limit} AI checks for today. They come back at midnight UTC.`;
  if (ai.state === 'busy_today') return 'Today’s free AI checks for everyone are used up. Please try again tomorrow.';
  if (ai.state === 'off') return 'The AI is switched off on this site at the moment.';
  return '';
}

/** Runs the AI on the same screenshot or words, and updates the result in place. */
export function AiSecondLook({ input, result }: { input: CheckInput; result: CheckResult }) {
  const { setResult, setDraft } = useApp();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ai = result.ai;
  const why = aiUnavailable(ai);
  const pictures = input.images?.length ?? 0;

  async function run() {
    setBusy(true); setError('');
    try {
      const images = (input.images ?? []).map(({ mediaType, data }) => ({ mediaType, data }));
      const next = await api.check({ ...input, images, imageConsent: images.length > 0, aiConsent: true, askAI: true });
      setResult(next);
      setDraft((d) => ({ ...d, aiConsent: true }));
      if (next.usedAI) setAsking(false);
      else setError(`The AI did not give an answer: ${next.fallbackReason ?? 'it was not available'}. This did not use up one of your checks.`);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  return (
    <section className="card stack-sm" aria-label="AI second look">
      {why ? <p>{why}</p> : !asking ? (
        <Button onClick={() => setAsking(true)}>Ask the AI for a second look ({ai!.left} of {ai!.limit} left)</Button>
      ) : (
        <>
          <p><strong>Send {pictures ? (pictures > 1 ? 'your screenshots' : 'your screenshot') : 'this chat'} to Google’s free Gemini AI?</strong></p>
          <p className="muted">{pictures ? 'Cover names, bank details and passwords first if you can.' : 'Names, emails and phone numbers I can find are removed first.'} Google may use free-tier content to improve its products. For people 18 or over.</p>
          {busy && <p role="status">Waiting for the AI. This can take up to a minute, and you can keep reading below.</p>}
          <div className="chips">
            <Button disabled={busy} onClick={run}>{busy ? 'Asking the AI…' : 'Yes, send it'}</Button>
            <Button variant="secondary" disabled={busy} onClick={() => setAsking(false)}>Cancel</Button>
          </div>
        </>
      )}
      <ErrorNote message={error} />
    </section>
  );
}
