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

const UNSAFE = /\b(safe(ly|ty)?|trust ?worthy|legit(imate)?|genuine(ly)?|not (a )?scam|no (risk|red flags?|warning)|nothing to worry|go ahead|you (can|should) (send|pay|trust))\b|https?:|www\.|\d{7,}/i;

/** Words from the AI are shown only sentence by sentence, and never one that reassures or adds a link. */
// Strong claims the AI may only repeat when the chat makes them itself.
const CLAIMED = [/guarant/i, /risk[- ]?free/i];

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

/** True when every such fact in the sentence is also in the chat. */
function inChat(sentence: string, chat: string) {
  const said = plain(chat);
  const numbers = new Set(said.match(/\d+(?:\.\d+)*/g) ?? []);
  return FACTS.every((re) => (sentence.match(re) ?? []).every((found) => {
    const f = plain(found);
    return /^\d/.test(f) ? numbers.has(f) : said.includes(f) || said.replace(/ /g, '').includes(f.replace(/ /g, ''));
  }));
}

export function cleanAi(text: string | undefined, max = 600, chat = ''): string {
  return (text ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
    .split(/(?<=[.?!])\s+/).filter((s) => s && !UNSAFE.test(s) && !CLAIMED.some((c) => c.test(s) && !c.test(chat)) && (!chat || inChat(s, chat))).join(' ');
}
