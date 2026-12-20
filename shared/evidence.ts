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

export function cleanAi(text: string | undefined, max = 600, chat = ''): string {
  return (text ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
    .split(/(?<=[.?!])\s+/).filter((s) => s && !UNSAFE.test(s) && !CLAIMED.some((c) => c.test(s) && !c.test(chat))).join(' ');
}
