import type { AiStatus } from '../../shared/types';
import { Choice } from './ui';

export const AI_NOTICE = 'Your text will be sent to Google’s free Gemini service. On the free tier, Google may use it to improve its products. Don’t include names, bank details or passwords.';

/** The box that must be ticked before anything goes to the AI, plus what to expect when it cannot run. */
export function AiConsent({ status, checked, onChange }: { status: AiStatus | undefined; checked: boolean; onChange: (on: boolean) => void }) {
  if (!status) return null;
  if (status.state !== 'ready') {
    const why = {
      off: 'The AI check is not available right now.',
      region: 'The AI check is not available in your country.',
      used_up: `AI checks left today: 0 of ${status.limit}. They come back at midnight UTC.`,
      busy_today: 'Today’s AI checks for everyone are used up. Please try again tomorrow.',
    }[status.state];
    return <p className="note">{why} The rule-based check still runs, and it is free and unlimited.</p>;
  }
  return (
    <div className="note">
      <p><strong>Optional AI check</strong></p>
      <p id="ai-notice">{AI_NOTICE}</p>
      <p className="small">People at Google may read it. Screenshots are sent too, and I cannot hide anything inside a picture.</p>
      <Choice type="checkbox" name="aiConsent" checked={checked} onChange={onChange}>I agree. Also check with AI (18 or over)</Choice>
      <p className="small">AI checks left today: {status.left} of {status.limit}. Without the box ticked, nothing is sent to Google and screenshots are not read.</p>
    </div>
  );
}
