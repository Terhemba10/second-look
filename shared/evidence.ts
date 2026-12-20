// A quote is only shown if it really is in the text that was read. Case, spacing and punctuation are ignored.
const LETTERS = /[\p{L}\p{N}£$€]/u;

function squash(s: string) {
  let text = '';
  const at: number[] = [];
  for (let i = 0; i < s.length; i++) if (LETTERS.test(s[i])) { text += s[i].toLowerCase(); at.push(i); }
  return { text, at };
}

export const norm = (s: string) => squash(s).text;

/** The matching part of `text`, exactly as it is written there, or null. */
export function findQuote(quote: string, text: string): string | null {
  const q = norm(quote);
  if (q.length < 4) return null;
  const t = squash(text);
  const i = t.text.indexOf(q);
  if (i < 0) return null;
  let end = t.at[Math.min(i + q.length, t.at.length) - 1] + 1;
  while (/[.?!,’'”"]/.test(text[end] ?? '')) end++;
  return text.slice(t.at[i], end).slice(0, 200);
}

/**
 * True when the device's reading of a screenshot has this line too. About one slip in ten characters is
 * allowed, but every number must be there: the AI may tidy a line, never add one or change an amount.
 */
export function readByDevice(line: string, device: string): boolean {
  const digits = (s: string) => s.replace(/(?<=\d),(?=\d)/g, '').match(/\d+/g) ?? [];
  const a = norm(line);
  const b = norm(device.replace(/^\s*(them|me|unknown)\s*:/gim, ''));
  const numbers = new Set(digits(device));
  if (!a || !digits(line).every((n) => numbers.has(n))) return false;
  if (b.includes(a)) return true;
  const allowed = Math.floor(a.length / 10);
  if (!allowed) return false;
  // Edit distance from the line to the closest stretch of the device's text.
  let row = Array.from({ length: a.length + 1 }, (_, i) => i);
  for (const ch of b) {
    const next = [0];
    for (let i = 1; i <= a.length; i++) next.push(Math.min(row[i] + 1, next[i - 1] + 1, row[i - 1] + (a[i - 1] === ch ? 0 : 1)));
    if (next[a.length] <= allowed) return true;
    row = next;
  }
  return false;
}

export const UNSAFE = /\b(safe(ly|ty)?|trust ?worthy|legit(imate)?|genuine(ly)?|not (a )?scam|no (risk|red flags?|warning)|nothing to worry|go ahead|you (can|should) (send|pay|trust))\b|https?:|www\.|\d{7,}/i;

/** Words from the AI are shown only sentence by sentence, and never one that reassures or adds a link. */
// Strong claims the AI may only repeat when the chat makes them itself.
export const CLAIMED = [/guarant/i, /risk[- ]?free/i];

// Facts a sentence must take from the chat: apps and payment services, numbers, dates and names.
const FACTS = [
  /\b(facebook|instagram|whats ?app|telegram|messenger|snapchat|tik ?tok|tinder|bumble|hinge|twitter|linkedin|wechat|viber|skype|discord|paypal|zelle|venmo|cash ?app|western union|moneygram|binance|coinbase)\b/gi,
  /\bSignal\b/g,
  /\d+(?:[,.]\d+)*/g,
  /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|thousand|million)\b/gi,
  /\b(January|February|March|April|June|July|August|September|October|November|December)\b|\bMay(?= \d)/g,
  /\b(mon|tues|wednes|thurs|fri|satur|sun)day\b/gi,
  // A capitalised word inside a sentence, or one that opens it and then does something, is a name.
  /(?<=[\p{L}\p{N},;] )[A-Z][a-z]{2,}/gu,
  /^(?!(?:The|This|That|These|Those|They|There|Someone|Something|Nothing|Everything|Money|Secrecy|Urgency|Pressure|Trust|Payment|Crypto|Investment|Love|Contact|Nobody|Anyone|What|Which|Who|Moving|Keeping|Asking|Romance|Scammers|Affection|Friendship|Conversation|Chat|Message|Request|Demands|She) )[A-Z][a-z]{2,}(?=['’]s\b| (?:and|asked|asks|says|said|claims|claimed|wrote|told|wants|is|has|will|sent|started)\b)/g,
];
const plain = (s: string) => s.toLowerCase().replace(/(?<=\d),(?=\d)/g, '').replace(/[’]/g, "'");

// What each pattern above finds, in words.
const KINDS = ['an app or service', 'an app or service', 'an amount or number', 'an amount or number', 'a date', 'a day', 'a name', 'a name'];

/** The first such fact in the sentence that the chat does not have, in words, or null. */
export function missingFact(sentence: string, chat: string): string | null {
  const said = plain(chat);
  const numbers = new Set(said.match(/\d+(?:\.\d+)*/g) ?? []);
  const at = FACTS.findIndex((re) => !(sentence.match(re) ?? []).every((found) => {
    const f = plain(found);
    return /^\d/.test(f) ? numbers.has(f) : said.includes(f) || said.replace(/ /g, '').includes(f.replace(/ /g, ''));
  }));
  return at < 0 ? null : KINDS[at];
}

export function cleanAi(text: string | undefined, max = 600, chat = ''): string {
  return (text ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
    .split(/(?<=[.?!])\s+/).filter((s) => s && !UNSAFE.test(s) && !CLAIMED.some((c) => c.test(s) && !c.test(chat)) && (!chat || !missingFact(s, chat))).join(' ');
}
