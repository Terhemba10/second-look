// The words around a result, chosen by what was found in this chat.
import { CORE_RULE } from './flags.js';
import type { FlagHit, Verdict } from './types.js';

// First match wins, so the more specific stories come first.
const WHY: [string[], string][] = [
  [['recovery'], 'People who have lost money are often contacted again by someone offering to get it back. The fee they ask for is usually a second loss.'],
  [['money_mule', 'create_account', 'share_details', 'overpayment'], 'Criminals borrow other people’s accounts and details to move stolen money. The person who lent them is often left to answer for it.'],
  [['crypto', 'invest_pivot'], 'These stories usually start friendly, then turn to “investing together”. The profits on screen go up until you try to take money out.'],
  [['gift_cards'], 'Gift cards are asked for because the codes can be spent at once and are very hard to trace or get back.'],
  [['card_frozen', 'cant_access_card', 'travel', 'tickets', 'medical', 'school_fees', 'release_fee', 'romance_money'], 'These stories usually build closeness first, then bring a sudden problem that only your money can fix. After one payment, another problem tends to follow.'],
  [['borrow', 'growing_payments'], 'Requests often start small and grow, until savings or borrowing are being used to keep up.'],
  [['secrecy', 'urgency'], 'Hurry and secrecy are used to stop you asking someone who might notice what you cannot yet see.'],
  [['cant_meet', 'story_type', 'fast_love', 'moved_app', 'story_mismatch'], 'Many scams begin with quick, warm attention and a reason why you cannot meet. Money is usually mentioned later.'],
  [['money_request', 'online_ask'], 'A first request is often small and reasonable sounding. It can be a way of finding out whether more will follow.'],
];

export function whyCommon(flags: FlagHit[]): string {
  const found = new Set(flags.map((f) => f.id));
  return WHY.find(([ids]) => ids.some((id) => found.has(id)))?.[1] ?? '';
}

// Why a sign matters, said around the words that set it off.
const HERE: Record<string, string> = {
  gift_cards: 'gift card codes are spent within minutes and cannot be got back', money_mule: 'money passing through your account may be stolen, and you could be held responsible',
  create_account: 'an account in your name can be used for crime that leads back to you', share_details: 'with these, someone can get into your money or pretend to be you',
  online_ask: 'someone you have not met is asking for money or a way to it, and the chat alone cannot show why',
  invest_pivot: 'an offer to guide your investing from someone you know only online is a common way into a fake platform',
  crypto: 'money sent as crypto or to a trading platform is very hard to recover', card_frozen: 'a frozen card with a promise to repay is a well-known way of getting your money',
  cant_access_card: 'it gives a reason why only your money will do', release_fee: 'real prizes, parcels and payouts do not need you to pay first',
  recovery: 'a fee to get lost money back is usually a second loss', overpayment: 'the first payment can bounce after you have sent the “extra” back',
  borrow: 'borrowed or retirement money is the hardest to replace', travel: 'money for visits and leave is often followed by another problem',
  tickets: 'someone you have not met can take ticket money and never travel', medical: 'a sudden bill puts pressure on you to pay before checking',
  school_fees: 'you cannot easily check the child, the school or the bill', money_request: 'you are being asked for money and the chat alone cannot show the reason is true',
  secrecy: 'it keeps away the people who might help you notice something', urgency: 'hurry stops you from checking',
  cant_meet: 'you have no way to see who you are talking to', story_type: 'this kind of job or story is often used to explain why someone is far away',
  fast_love: 'strong feelings very early can make a later request hard to refuse', moved_app: 'leaving the first app removes its safety checks',
  growing_payments: 'repeat requests tend to grow', story_mismatch: 'details that change are worth checking',
};

export function whyHere(flag: FlagHit, who: string): string {
  const phrase = (flag.phrases[0] ?? flag.quotes[0] ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const reason = HERE[flag.id];
  return reason && phrase ? `When ${who} wrote “${phrase}”, it matters because ${reason}.` : flag.explain;
}

const PAUSE = 'Take the 24-hour pause. Real problems can usually wait a day.';
const TRUSTED = 'Ask someone you trust to read this chat with you.';
const BANK = 'If you have already paid, contact your bank today.';
const THIRD_PARTY = /\b(friend|agent|lawyer|solicitor|manager|courier|assistant|accountant|colleague)([’']?s)? (bank )?account\b/i;
const MONEY = ['money_request', 'online_ask', 'card_frozen', 'cant_access_card', 'travel', 'tickets', 'medical', 'school_fees', 'romance_money'];

/** Three to five calm steps about what is in this chat. `next` is how to get a fuller check. */
export function nextSteps(level: Verdict, flags: FlagHit[], next = '', amount = ''): string[] {
  const found = new Set(flags.map((f) => f.id));
  if (level === 'low') return [CORE_RULE, 'If they start asking for money, or something changes, check again.', TRUSTED];
  const about: [boolean, string][] = [
    [found.has('gift_cards'), 'Do not buy the gift cards, and do not send photos or numbers from any you have bought.'],
    [found.has('recovery') || found.has('release_fee'), `Do not pay ${amount ? `the ${amount}` : 'any fee'} to release or get back money. Honest help does not start with a fee to a stranger.`],
    [found.has('money_mule') || found.has('create_account') || found.has('overpayment'), 'Do not receive, move or return money for them, and do not open accounts for them.'],
    [found.has('share_details'), 'Do not share codes, ID or bank details. If you already have, tell your bank.'],
    [THIRD_PARTY.test(flags.flatMap((f) => f.quotes).join(' ')), 'They want you to pay into someone else’s account. That hides where the money goes, so do not pay it.'],
    [found.has('crypto') || found.has('invest_pivot'), 'Do not open an account or add money anywhere they suggest, and do not buy or send crypto.'],
    [MONEY.some((id) => found.has(id)), `Do not send ${amount ? `the ${amount}` : 'any money'} today.`],
    [found.has('secrecy'), 'They asked you to keep this quiet. Do the opposite and tell someone.'],
    [found.has('urgency'), `They are pushing you to hurry. ${PAUSE}`],
  ];
  const specific = about.filter(([when]) => when).map(([, step]) => step);
  if (level === 'partial' || level === 'unchecked') {
    return [...(next ? [next] : []), ...(specific.length ? specific.slice(0, 2) : ['Do not send money while you are still unsure.']), TRUSTED, BANK];
  }
  const steps = specific.slice(0, 3);
  if (!found.has('urgency')) steps.push(PAUSE);
  return [...steps, TRUSTED, BANK].slice(0, 5);
}

const BY_CLAIM: Record<string, string> = {
  soldier: 'Which unit are you with, and how can I contact its welfare office myself? (Armies do not charge for leave or flights home.)',
  recovery: 'Which regulator are you registered with, so I can find your firm and its number myself?',
  trader: 'Is this platform on a financial regulator’s register, and what is its registration number?',
  rig: 'Which company runs your rig, so I can ring its head office and ask how staff are paid?',
  medic: 'Which hospital or clinic do you work for, so I can ring it on a number I find myself?',
  engineer: 'Which company employs you, and why can it not help with this?',
  widow: 'Would you be happy to meet someone in my family before anything else happens?',
};
const VIDEO = 'Can we have a live video call where you do something I choose? (Even this is not proof.)';

/** Three questions that fit what they claim and ask. The video call one is always there. */
export function questions(flags: FlagHit[], claims: string[] = []): string[] {
  const found = new Set(flags.map((f) => f.id));
  const out = claims.map((c) => BY_CLAIM[c]).filter(Boolean).slice(0, 1);
  if (found.has('card_frozen') || found.has('cant_access_card')) out.push('Why can your own bank or family not help with your card?');
  if (found.has('gift_cards')) out.push('Why does it have to be gift cards, and not your own bank?');
  if (found.has('money_request')) out.push('What exactly is the money for, and who else have you asked?');
  out.push('Are you happy for me to talk this over with my family or a friend first?', 'What is the name of the place you work or live, so I can find its number myself?');
  return [...out.slice(0, 2), VIDEO];
}
