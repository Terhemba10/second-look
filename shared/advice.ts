// The words around a result: why the pattern is common, what to do, and what to ask. Fixed text only.
import { CORE_RULE } from './flags.js';
import type { FlagHit, Verdict } from './types.js';

// First match wins, so the more specific stories come first.
const WHY: [string[], string][] = [
  [['recovery'], 'People who have lost money are often contacted again by someone offering to get it back. The fee they ask for is usually a second loss.'],
  [['money_mule', 'create_account', 'share_details', 'overpayment'], 'Criminals borrow other people’s accounts and details to move stolen money. The person who lent them is often left to answer for it.'],
  [['crypto'], 'These stories usually start friendly, then turn to “investing together”. The profits on screen go up until you try to take money out.'],
  [['gift_cards'], 'Gift cards are asked for because the codes can be spent at once and are very hard to trace or get back.'],
  [['card_frozen', 'cant_access_card', 'travel', 'tickets', 'medical', 'school_fees', 'release_fee', 'romance_money'], 'These stories usually build closeness first, then bring a sudden problem that only your money can fix. After one payment, another problem tends to follow.'],
  [['borrow', 'growing_payments'], 'Requests often start small and grow, until savings or borrowing are being used to keep up.'],
  [['secrecy', 'urgency'], 'Hurry and secrecy are used to stop you asking someone who might notice what you cannot yet see.'],
  [['cant_meet', 'story_type', 'fast_love', 'moved_app', 'story_mismatch'], 'Many scams begin with quick, warm attention and a reason why you cannot meet. Money is usually mentioned later.'],
  [['money_request'], 'A first request is often small and reasonable sounding. It can be a way of finding out whether more will follow.'],
];

export function whyCommon(flags: FlagHit[]): string {
  const found = new Set(flags.map((f) => f.id));
  return WHY.find(([ids]) => ids.some((id) => found.has(id)))?.[1] ?? '';
}

const PAUSE = 'Take the 24-hour pause. Real problems can usually wait a day.';
const TRUSTED = 'Ask someone you trust to read the chat with you.';
const BANK = 'If you have already paid, contact your bank today.';

/** Three to five calm steps. `next` is how to get a fuller check, when this one was not complete. */
export function nextSteps(level: Verdict, flags: FlagHit[], next = ''): string[] {
  const found = new Set(flags.map((f) => f.id));
  if (level === 'stop') {
    const never = found.has('share_details') || found.has('create_account') || found.has('money_mule')
      ? 'Do not share codes, ID or account details, and do not move money for them.'
      : 'Do not send gift cards or cryptocurrency.';
    return ['Do not send anything today.', PAUSE, TRUSTED, never, BANK];
  }
  if (level === 'caution') return ['Do not send anything today.', PAUSE, TRUSTED, 'Check their story yourself, using phone numbers and websites you find on your own.', BANK];
  if (level === 'low') return [CORE_RULE, 'If they start asking for money, or something changes, check again.', TRUSTED];
  return [...(next ? [next] : []), 'Do not send money while you are still unsure.', TRUSTED, BANK];
}

export function questions(flags: FlagHit[]): string[] {
  const found = new Set(flags.map((f) => f.id));
  const second = found.has('cant_access_card') || found.has('card_frozen') || found.has('money_request') || found.has('money_mule')
    ? 'Why can you not use your own account or card, and who else could help you?'
    : found.has('crypto')
      ? 'Which company runs this platform, so I can look it up myself before doing anything?'
      : 'What is the name of the place you work or live, so I can find its number myself?';
  return [
    'Can we have a live video call now, where you do something I choose? (Even this is not proof.)',
    second,
    'Are you happy for me to talk this over with my family or a friend first?',
  ];
}
