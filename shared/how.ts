// "How this was checked": the same words on the screen and in the PDF.
import type { How } from './types.js';

const READ: Record<How['read'], string> = {
  gemini: 'Read by Google Gemini', device: 'Read on your device', typed: 'Typed text, no reading needed', failed: 'Could not read', none: 'No conversation was added',
};
const AI: Record<How['ai'], string> = {
  ran: 'Ran', not_needed: 'Not needed: the rules were already clear', too_little: 'Not used: there was too little to read', not_ticked: 'Not used: you chose not to send it',
  region: 'Not used: not available in your country (UK, EU, Switzerland)', used_up: 'Not used: you have used today’s AI checks',
  busy: 'Not used: AI is temporarily busy, try again later', unavailable: 'Not used: AI is temporarily unavailable',
};

const FIX: Record<NonNullable<How['correction']>, string> = {
  ran: 'Ran once', not_needed: 'Not needed: nothing to correct', skipped: 'Did not run: failing items were set aside', failed: 'Did not work: failing items were set aside',
};

export function howSteps(how: Pick<How, 'read' | 'rules' | 'ai' | 'correction' | 'demo'>) {
  return [
    { key: 'read', title: how.read === 'typed' ? 'Reading' : 'Screenshot read', text: READ[how.read], ok: how.read !== 'failed' && how.read !== 'none' },
    { key: 'rules', title: 'Our scam-pattern rules', text: `Ran, found ${how.rules} ${how.rules === 1 ? 'sign' : 'signs'}`, ok: true },
    { key: 'ai', title: 'AI analysis', text: how.demo ? 'Scripted demo, no AI was called' : AI[how.ai], ok: how.ai === 'ran' || how.ai === 'not_needed' },
    ...(how.correction ? [{ key: 'fix', title: 'Correction step', text: FIX[how.correction], ok: how.correction === 'ran' || how.correction === 'not_needed' }] : []),
  ];
}
