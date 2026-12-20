import type { Message } from './types.js';

// "[12/03/2025, 14:05] Daniel: hi", "12/03/2025, 14:05 - Daniel: hi", "Daniel: hi"
const STAMP = /^\s*(?:\[[^\]]{3,40}\]\s*|\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4},?\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:\s?[AP]\.?M\.?)?\s*[-–]\s*)?/i;
const SENDER = /^([\p{L}][\p{L}\p{M} .'’_-]{0,30}?):\s+(.*)$/u;
const ME = /^(me|you|i|myself)$/i;
// Labels that look like "Name:" but are just part of a sentence.
const NOT_NAMES = /^(ps|p\.s\.|note|also|so|ok|okay|hi|hello|reminder|re|subject|important|warning|fyi|http|https)$/i;

const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]{0,6}';
const DAY = new RegExp(`^(?:day ?\\d{1,3}|today|yesterday|(?:mon|tues|wednes|thurs|fri|satur|sun)day(?:,? .{3,20})?|\\d{1,2} ${MONTH}(?:,? \\d{4})?|${MONTH} \\d{1,2}(?:,? \\d{4})?|\\d{1,4}[/.-]\\d{1,2}[/.-]\\d{1,4})$`, 'i');

/** The day written on a separator line, or ''. */
export function dayLabel(line: string): string {
  const s = line.replace(/^[\s—–-]+|[\s—–-]+$/g, '');
  return DAY.test(s) && (!/^(mon|tue|wed|thu|fri|sat|sun|today|yesterday)/i.test(s) || /[—–]/.test(line)) ? s : '';
}

export function parseChat(text: string, theirName?: string): Message[] {
  const out: Message[] = [];
  let day = '';
  for (const raw of text.split(/\r?\n/)) {
    const marker = dayLabel(raw.trim());
    if (marker) { day = marker; continue; }
    const stamp = STAMP.exec(raw)?.[0] ?? '';
    const date = /\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}/.exec(stamp)?.[0];
    if (date) day = date;
    const line = raw.replace(STAMP, '').trim();
    if (!line) continue;
    const m = SENDER.exec(line);
    if (m && !NOT_NAMES.test(m[1].trim())) {
      out.push({ from: 'unknown', name: m[1].trim(), text: m[2].trim(), ...(day && { day }) });
    } else if (out.length && !STAMP.exec(raw)?.[0]?.trim()) {
      out[out.length - 1].text += ' ' + line; // wrapped line
    } else {
      out.push({ from: 'unknown', text: line, ...(day && { day }) });
    }
  }

  const names = [...new Set(out.map((m) => m.name).filter((n): n is string => !!n))];
  const first = theirName?.trim().toLowerCase().split(/\s+/)[0];
  const matchesThem = (n: string) => !!first && n.toLowerCase().includes(first);
  const hasMe = names.some((n) => ME.test(n));
  const hasThem = names.some(matchesThem);

  for (const m of out) {
    if (!m.name) continue;
    if (ME.test(m.name)) m.from = 'me';
    else if (matchesThem(m.name)) m.from = 'them';
    // Two people and we know which one is "them": the other one is the user.
    else if (!hasMe && hasThem && names.length === 2) m.from = 'me';
    else m.from = 'them';
  }
  return out;
}

export function formatChat(messages: Message[]): string {
  return messages
    .map((m) => `${m.from === 'me' ? 'Me' : (m.name ?? 'Them')}: ${m.text}`)
    .join('\n');
}
