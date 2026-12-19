// One general question instead of a keyword list per scam: is this person asking you for money, or for
// something that reaches your money? And is there anything around the ask that makes it worse?
import type { CheckInput, Message } from './types.js';

/** Money, or something that leads to it. */
const THING = /[£$€]\s?\d|\b\d[\d,.]* ?(dollars|pounds|euros|usdt|btc|bucks|quid|cad|gbp|usd)\b|\b(money|cash|funds?|fees?|charges?|deposits?|payments?|duty|customs|clearance|bail|tax(es)?|arrears|fine|retainer|pension|401 ?\(?k\)?|rrsp|savings|loan|gift ?cards?|vouchers?|bitcoin|btc|crypto\w*|usdt|forex|code|(\d|six|four) ?(numbers|digits)|password|passport|log ?in|pin|card (number|details)|bank|account|parcel|package|ticket|flight|airfare|visa|surgery|operation|treatment|hospital|clinic|tuition|school|rent|half|the difference|the rest|transfer)\b/i;

/** Words that turn a mention into a request. */
const REQUEST = /\b(can|could|will|would|can'?t) (you|u)\b|\b(please|pls|plz)\b|\b(you|u)('ll| will)? (only |just )?(need|have|must|should)( to)?\b|\bi (still |really )?need\b|\bhelp (me|us|her|him)\b|\bif (you|u) (can |could )?(help|send|pay|cover|lend)\b|(^|[.?!,;:]\s*|\b(and|then|so|just|now|kindly|quickly|first) )(send|pay|buy|grab|get|lend|wire|transfer|deposit|withdraw|open|put|move|forward|read|share|give|text|settle|top ?up|invest|download|register|take out|cover|accept|receive)\b|\b(send|give|read|text|forward|lend|loan|spot|wire|e-?transfer) (it |that |them |the \w+ )?(to )?(me|us)\b|\blet me (use|have) your\b|\bwhenever (you|u) (get|can|have)\b|\byour (half|share) is\b|\b(use|borrow) your\b/i;

/** A price put on something, which is a request without the word "please". */
const COST = /\b(fee|charge|deposit|payment|tax|duty|bail|cost|retainer)s?\b[^.?!]{0,50}\b(first|upfront|up front|required|needed|payable|due|to (release|unlock|join|begin|start|proceed|claim|open|withdraw|process))\b|\b(need|needs|require[sd]?|costs?|takes?|only asks?|asks?|wants?|demand\w*|is|are)\b[^.?!]{0,25}\b(a |an |the )?(small |one )?(\w+ )?(fee|deposit|bail|retainer|charge)\b|\b(need|needs|require[sd]?|wants?)\b[^.?!]{0,30}([£$€]\s?\d|\b\d[\d,]* (dollars|pounds)\b|\bmoney\b)|\b(pay|send)\b[^.?!]{0,30}\bfirst\b|\bwithout (a |the )?(deposit|fee|payment)\b|\b(we|i) (take|charge)\b[^.?!]{0,30}([£$€]\s?\d|\b(fee|deposit|percent|%))|\b(isn'?t|not) paid\b|\byou owe\b|\bto (release|unlock|withdraw)\b[^.?!]{0,60}\b(pay|fee|deposit|tax|send)\b/i;

/** The speaker giving, not asking. */
const GIVING = /\b(i('ll| will| can| am going to)?|i('ve| have)?|we('ll| will)?) (sent|send|paid|pay|cover(ed)?|transferr?ed|got (it|this) covered)( you| u)\b|\bgot it covered\b/i;
const NEGATED = /\b(don'?t|do not|never|no need to|not asking you to|without you|you don'?t (have|need) to|won'?t ask)\b[^.?!,]{0,25}$/i;

/** Paying face to face, after seeing the thing, is the safe way round. */
const ON_COLLECTION = /\b(when|once|after) (you|u) (collect|pick (it |them )?up|have seen (it|them)|see (it|them))\b|\bon collection\b/i;

export interface Ask { quote: string; index: number }

const theirs = (messages: Message[]) => messages.filter((m) => m.from !== 'me');
const sentences = (text: string) => text.split(/(?<=[.?!])\s+|\n/).filter(Boolean);

/** The first sentence of theirs that asks for money or a way to it. */
export function findAsk(messages: Message[]): Ask | null {
  for (const [index, m] of theirs(messages).entries()) {
    for (const s of sentences(m.text)) {
      const cost = COST.exec(s);
      const want = cost ?? (THING.test(s) ? REQUEST.exec(s) : null);
      if (!want || GIVING.test(s) || ON_COLLECTION.test(s) || NEGATED.test(s.slice(0, want.index))) continue;
      return { quote: s.length > 140 ? `${s.slice(0, 130).trim()}…` : s, index };
    }
  }
  return null;
}

const AGGRAVATORS: [string, RegExp][] = [
  ['an app, site or link to use', /\b(platform|download|install|register|sign ?up|trading app|my app|this app|the app|link|website|the site)\b/i],
  ['an unusual way to pay', /\b(gift ?cards?|vouchers?|bitcoin|btc|usdt|crypto\w*|western union|moneygram|(bitcoin|crypto) (machine|atm)|courier)\b|\b(agent|friend|lawyer|solicitor|manager|assistant|colleague|accountant)([’']?s)? (bank )?account\b|\b(my|their|his|her) (agent|friend|lawyer|manager)[^.?!]{0,30}\baccount\b/i],
  ['pressure to hurry', /\b(urgent\w*|right now|right away|immediately|asap|as soon as|hurry|today|tonight|by (monday|tuesday|wednesday|thursday|friday|midnight)|this week|quickly|before it'?s too late|or (they|i)('ll| will))\b/i],
];

/** What makes an ask worse, with the words that show it. */
export function aggravator(messages: Message[]): { what: string; quote: string } | null {
  for (const [what, re] of AGGRAVATORS) {
    for (const m of theirs(messages)) {
      const s = sentences(m.text).find((x) => re.test(x));
      if (s) return { what, quote: s.length > 140 ? `${s.slice(0, 130).trim()}…` : s };
    }
  }
  return null;
}

const ONLINE_WORDS = /dating|tinder|hinge|bumble|match\.com|online|app\b|facebook|instagram|whats ?app|telegram|snapchat|tiktok|discord|game|words with friends|wrong number|random (text|message)|linkedin|forum|group chat/i;
const ONLINE_TALK = /\b(wrong number|we matched|matched (on|with) (you|u)|your (profile|post|photo)|saw (your|ur) (post|comment))\b/i;
const ONLINE_PLATFORMS = new Set(['Facebook', 'Instagram', 'Dating app', 'X', 'Telegram']);

/** Is there any sign this is someone met online? Only used when the user has not said either way. */
export function looksOnline(input: Pick<CheckInput, 'platform' | 'about'>, messages: Message[]) {
  return ONLINE_PLATFORMS.has(input.platform ?? '') || ONLINE_WORDS.test(input.about.howMet ?? '') || theirs(messages).some((m) => ONLINE_TALK.test(m.text));
}

/** Secrecy that cuts someone off from the people who could help, not a surprise party. */
export const ISOLATING = /\b(tell (the|your) bank|bank asks|(don'?t|do not|please don'?t|better not) (tell|mention (this|it) to) (your|the bank|anyone|anybody|a soul)|(your )?(family|kids|children|friends|daughter|son|bank)\b[^.?!]{0,30}\b(won'?t|will not|wouldn'?t|don'?t) understand)\b/i;
export const SURPRISE = /\b(surprise|party|birthday|present|gift for|anniversary|christmas)\b/i;
