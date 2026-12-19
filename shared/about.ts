// What the user told us about the other person: listed back, compared with the chat, and turned into
// links the user opens themselves. Everything here runs in the browser. Nothing is looked up for them.
import type { About, CheckInput, Message } from './types.js';

export const CANNOT_CHECK = 'I cannot confirm who this person is, and I do not look people up.';

const LABELS: [keyof About, string][] = [
  ['name', 'Name they use'], ['username', 'Profile or username'], ['location', 'Where they say they are'], ['job', 'What they say they do'],
  ['howMet', 'How you met'], ['askedFor', 'What they asked for'], ['phone', 'Phone number'], ['email', 'Email address'],
  ['website', 'Website they sent'], ['wallet', 'Crypto wallet'], ['business', 'Company they mention'],
];

export function told(input: Pick<CheckInput, 'about' | 'platform'>): [string, string][] {
  const rows: [string, string][] = LABELS.flatMap(([key, label]) => {
    const value = input.about[key];
    return typeof value === 'string' && value.trim() ? [[label, value.trim()] as [string, string]] : [];
  });
  if (input.platform) rows.push(['Where you met', input.platform]);
  return rows;
}

const JOBS: [RegExp, string][] = [
  [/\b(soldier|army|military|navy|marines?|air force|peace ?keep\w*|deployed)\b/i, 'in the armed forces'],
  [/\b(oil ?rig|offshore)\b/i, 'working offshore'],
  [/\b(doctor|surgeon|nurse|medic)\b/i, 'a doctor or nurse'],
  [/\b(engineer|contractor)\b/i, 'an engineer or contractor'],
  [/\b(trader|analyst|broker|investor)\b/i, 'a trader or investor'],
];
const kinds = (text: string) => JOBS.filter(([re]) => re.test(text)).map(([, label]) => label);
const PLACE = /\b(?:[Ii]'?m|[Ii] am|[Ii] live|[Ss]tationed|[Pp]osted|[Ww]orking|[Bb]ased)\s+(?:(?:currently|now|still|here)\s+)?(?:in|at|near)\s+([A-Z][\p{L}]+(?: [A-Z][\p{L}]+)?)/u;

/** Things worth asking about, each with the reason. A mismatch is a question, not proof. */
export function consistency(input: Pick<CheckInput, 'about' | 'facts'>, messages: Message[]): string[] {
  const { about, facts } = input;
  const theirs = messages.filter((m) => m.from !== 'me').map((m) => m.text);
  const all = theirs.join('\n');
  const out: string[] = [];

  const job = kinds(about.job ?? '');
  const inChat = kinds(theirs.filter((t) => /\b(i|i'?m|my|we)\b/i.test(t)).join('\n'));
  const other = inChat.find((k) => !job.includes(k));
  if (job.length && other) out.push(`You told me they say they are ${job[0]}, but their messages also sound like someone ${other}. Ask which it is, and why.`);
  if (job.includes('in the armed forces') || inChat.includes('in the armed forces')) out.push('Armed forces do not ask the public to pay for leave, flights home, parcels or medical care.');

  const place = theirs.map((t) => PLACE.exec(t)).find(Boolean);
  if (about.location && place && !about.location.toLowerCase().includes(place[1].toLowerCase()) && !place[1].toLowerCase().includes(about.location.toLowerCase())) {
    out.push(`You told me they say they are in ${about.location}, but one message says “${place[0]}”. Ask them about it.`);
  }
  if (/wrong (number|person)|random (text|message)|by mistake/i.test(about.howMet ?? '') || /\b(wrong number|is this [A-Z]\w+\?)/.test(all)) {
    out.push('A chat that starts with a “wrong number” message is a common opening for investment scams.');
  }
  if (/dating|tinder|hinge|bumble|facebook|instagram|game|words with friends/i.test(about.howMet ?? '') && facts.metInPerson !== 'yes') {
    out.push('You met online, so their photos, name and job are only what they have told you.');
  }
  if (about.askedFor && facts.metInPerson !== 'yes') out.push(`They have asked for something (“${about.askedFor}”) and you have not met in person. That is the point to stop and check.`);
  if (about.email && /@(gmail|yahoo|outlook|hotmail|aol|icloud|proton)/i.test(about.email) && (about.business || /army|military|bank|official|\bun\b/i.test(about.email))) {
    out.push('The email is a free personal address, but it is tied to an organisation. Organisations usually use their own web address.');
  }
  return out;
}

export interface SelfLink { title: string; url: string }
const search = (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;
const quoted = (v: string) => `"${v.replace(/"/g, '').trim()}"`;

/** Links the user opens in their own browser. We send nothing anywhere. */
export function selfLinks(about: About): SelfLink[] {
  const links: SelfLink[] = [
    { title: 'Reverse image search their photo (Google Lens)', url: 'https://lens.google.com/' },
    { title: 'Reverse image search their photo (TinEye)', url: 'https://tineye.com/' },
  ];
  if (about.name) links.push({ title: `Search “${about.name}” plus “scam”`, url: search(`${quoted(about.name)} scam`) });
  if (about.username) links.push({ title: 'Search the username', url: search(quoted(about.username)) });
  for (const [label, value] of [['phone number', about.phone], ['email address', about.email], ['website', about.website], ['company', about.business]] as const) {
    if (value) links.push({ title: `Search the ${label} plus “scam”`, url: search(`${quoted(value)} scam`) });
  }
  if (about.wallet) links.push({ title: 'Look for reports about the wallet (Chainabuse)', url: `https://www.chainabuse.com/address/${encodeURIComponent(about.wallet)}` });
  return links;
}

/** What they typed under "what they asked for" counts like a ticked box. */
export const ASKED_WORDS: [string, RegExp][] = [
  ['gift_cards', /gift ?cards?|vouchers?|itunes|google play|steam/i],
  ['crypto', /crypto|bitcoin|btc|usdt|invest|trading/i],
  ['release_fee', /\b(fee|customs|tax|charge)\b/i],
  ['borrow', /\b(loan|borrow|pension)\b/i],
  ['share_details', /\b(code|password|passport|log ?in|bank details|card (number|details))\b/i],
  ['money_request', /[£$€]\s?\d|\b(money|cash|pay|send|transfer|lend)\b/i],
];
