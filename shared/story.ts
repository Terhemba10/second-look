// "What I understood": built only from the words that were read, so every result is about this chat.
import { norm } from './evidence.js';
import type { FlagHit, Message, TimelineStep } from './types.js';

export const CLAIMS: [string, RegExp, string][] = [
  ['soldier', /\b(soldier|army|military|deployed|peace ?keeping|my unit|army base)\b/i, 'is a soldier or on a mission abroad'],
  ['recovery', /\b(recovery (agent|team|firm|service)|traced (the|your) (money|funds)|(recover|get back) (the|your) (lost )?(money|funds))\b/i, 'can get lost money back'],
  ['trader', /\b(trading (platform|app|account)|crypto|bitcoin|usdt|forex|invest(ment|ing)?)\b/i, 'can make money by trading or investing'],
  ['rig', /\b(oil ?rig|offshore)\b/i, 'works offshore on a rig'],
  ['medic', /\bi('?m| am) (a |an )?(\w+ )?(doctor|surgeon|nurse)\b/i, 'is a doctor or nurse'],
  ['engineer', /\bi('?m| am) (a |an )?(\w+ )?(engineer|contractor)\b/i, 'is an engineer working away'],
  ['widow', /\bwidow(er|ed)?\b/i, 'has lost a partner'],
];

export const EVENT: Record<string, string> = {
  gift_cards: 'asks you to buy gift cards', money_request: 'asks you for money', card_frozen: 'says their card or account is frozen',
  cant_access_card: 'says they cannot reach their own money', crypto: 'turns to crypto or trading', invest_pivot: 'offers to get you investing', online_ask: 'asks you for money or access', recovery: 'offers to recover lost money',
  release_fee: 'asks for a fee to release something', travel: 'asks for money to travel to you', tickets: 'asks you to pay for tickets',
  medical: 'raises a medical bill', school_fees: 'raises school fees', borrow: 'brings up loans or savings', money_mule: 'asks to move money through your account',
  create_account: 'asks you to open an account', share_details: 'asks for your codes or details', overpayment: 'says they paid too much',
  secrecy: 'asks you to keep it quiet', urgency: 'pushes you to hurry', cant_meet: 'says they cannot video call or meet', story_type: 'describes why they are far away',
  fast_love: 'speaks of strong feelings', moved_app: 'wants to move to another app', growing_payments: 'asks for more again',
};
const NOTABLE = ['money_request', 'online_ask', 'gift_cards', 'travel', 'tickets', 'medical', 'school_fees', 'release_fee', 'money_mule', 'create_account', 'share_details', 'overpayment', 'card_frozen', 'crypto', 'invest_pivot', 'recovery', 'secrecy'];
const AMOUNT = /(?:£|\$|€)\s?\d(?:[\d,.]*\d)?|\b\d(?:[\d,.]*\d)? ?(?:pounds|dollars|euros|usdt|btc)\b/gi;
const METHOD = /\b(gift ?cards?|bitcoin|usdt|bank transfer|wire transfer|western union|moneygram|paypal|cash ?app|cash)\b/gi;

// Which steps matter most when there are too many: what was asked for, then how they were cut off or
// drawn in, then how it started, then everything else.
const ASKS = ['money_request', 'gift_cards', 'travel', 'tickets', 'medical', 'school_fees', 'release_fee', 'money_mule', 'create_account', 'share_details', 'overpayment', 'borrow', 'growing_payments', 'invest_pivot', 'online_ask'];
const HOOKS = ['secrecy', 'moved_app', 'crypto', 'card_frozen', 'recovery'];
const rank = (id: string) => (ASKS.includes(id) ? 0 : HOOKS.includes(id) ? 1 : id === 'start' ? 2 : 3);
const MOST_STEPS = 7;

type Timed = Message & { time?: string };
interface Unit { text: string; from: Message['from']; day?: string }
/** Messages cut into sentences, so that order can be told even when lines ran together. */
const sentences = (messages: Timed[]): Unit[] =>
  messages.flatMap((m) => m.text.split(/(?<=[.?!])\s+/).filter(Boolean).map((text) => ({ text, from: m.from, day: m.day })));

const theirsIn = (messages: Message[]) => messages.filter((m) => m.from !== 'me');

export const amounts = (messages: Message[]) => [...new Set(theirsIn(messages).flatMap((m) => m.text.match(AMOUNT) ?? []))];

export const claimsIn = (messages: Message[]) => {
  const theirs = theirsIn(messages).map((m) => m.text).join(' ');
  return CLAIMS.filter(([, re]) => re.test(theirs)).map(([id]) => id);
};

const short = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')}…` : s);
const list = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : items[0]);

export function buildStory(messages: Timed[], flags: FlagHit[], opts: { name?: string; platform?: string; speakers: boolean }) {
  const theirs = theirsIn(messages);
  const words = theirs.reduce((n, m) => n + (m.text.match(/\p{L}{2,}/gu)?.length ?? 0), 0);
  const name = opts.name?.trim();
  const who = name || 'the other person';

  const units = sentences(messages);
  const events = flags.flatMap((f) => {
    if (!f.quotes[0] || !EVENT[f.id]) return [];
    const key = norm(f.phrases[0] ?? f.quotes[0]);
    // The quote that holds the telling words: for an invitation to invest, the invitation itself.
    const quote = f.quotes.find((q) => norm(q).includes(key)) ?? f.quotes[0];
    let index = units.findIndex((u) => u.from !== 'me' && norm(u.text).includes(key));
    if (index < 0) index = units.findIndex((u) => u.from !== 'me' && norm(u.text).length > 8 && norm(quote).includes(norm(u.text)));
    return [{ id: f.id, what: EVENT[f.id], index: index < 0 ? units.length : index, quote, day: units[index]?.day }];
  });

  const opening = units.find((u) => u.from !== 'me' && norm(u.text).length > 3);
  const start = opening && events.length && Math.min(...events.map((e) => e.index)) > 0
    ? [{ id: 'start', what: 'the chat starts', index: units.indexOf(opening), quote: short(opening.text, 90), day: opening.day }] : [];
  // Most important first, so that of two flags on the same words the more exact one is kept.
  const order = (e: { id: string }) => rank(e.id) * 100 + (ASKS.indexOf(e.id) + 1);
  const chosen: typeof events = [];
  for (const e of [...start, ...events].sort((a, b) => order(a) - order(b) || a.index - b.index)) {
    const same = (c: { quote: string }) => norm(c.quote).includes(norm(e.quote)) || norm(e.quote).includes(norm(c.quote));
    if (chosen.length < MOST_STEPS && !chosen.some(same)) chosen.push(e);
  }
  const timeline: TimelineStep[] = chosen.length >= 3
    ? chosen.sort((a, b) => a.index - b.index).map((e) => ({ when: e.day || 'time unknown', what: e.what, quote: e.quote })) : [];

  if (!flags.some((f) => f.quotes.length) && words < 15) {
    const summary = theirs.length
      ? `I only found ${theirs.length === 1 ? 'one short message' : `${theirs.length} short messages`}${opening ? ` (“${short(opening.text, 40)}”)` : ''}, so I can’t say much yet. Add more of the chat.`
      : 'I did not find any messages to read, so I can’t say what the chat is about. Add the chat.';
    return { summary, timeline };
  }

  const out = [`This is a chat between you and ${who}${opts.platform && opts.platform !== 'Other' ? ` on ${opts.platform}` : ''}${opts.speakers ? `, ${messages.length} messages long` : ''}.`];
  const claims = CLAIMS.filter(([id]) => claimsIn(messages).includes(id)).map(([, , c]) => c);
  out.push(`It opens with “${short(opening?.text ?? '')}”${claims.length ? `, and the chat suggests ${who} ${list(claims)}` : ''}.`);
  const named = [...events].sort((a, b) => a.index - b.index).filter((e) => NOTABLE.includes(e.id));
  // The general "asks you for money or access" is only worth saying when nothing more exact was found.
  const exact = named.some((e) => !['online_ask', 'secrecy'].includes(e.id));
  const did = [...new Set(named.filter((e) => !exact || e.id !== 'online_ask').map((e) => EVENT[e.id]))].slice(0, 4);
  const money = amounts(messages).slice(0, 4).join(', ');
  if (did.length) out.push(`In order, ${who} ${list(did)}${money ? ` (amounts mentioned: ${money})` : ''}.`);
  else out.push(money ? `Money is mentioned (${money}), but I did not find a clear demand.` : 'I did not find a request for money.');
  const methods = [...new Set(theirs.flatMap((m) => m.text.match(METHOD) ?? []).map((m) => m.toLowerCase()))].slice(0, 4);
  if (methods.length) out.push(`Ways of paying mentioned: ${list(methods)}.`);
  return { summary: out.join(' '), timeline };
}
