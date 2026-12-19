// Rule-based red-flag checker. Deterministic, so instructions hidden in a chat cannot change it.
import { ASKED_WORDS } from './about.js';
import { aggravator, findAsk, ISOLATING, looksOnline, SURPRISE } from './ask.js';
import { FLAGS, FLAG_BY_ID } from './flags.js';
import { analysePayments, RISKY_FUNDING } from './payments.js';
import type { CheckInput, Confidence, FlagHit, Level, Message } from './types.js';

interface Rule {
  id: string;
  res: RegExp[];
  /** Skip the match when the words just before it say "don't" / "no need to". */
  negatable?: boolean;
  /** Skip when the same message says it is already over, and nobody in the chat asks for anything. */
  overIf?: RegExp;
  /** Only meaningful when the two people have not met. */
  unmetOnly?: boolean;
}

const COIN = '(bitcoin|btc|usdt|tether|ethereum|crypto(currency)?|forex)';
const DOING = '(invest\\w*|trad(e|es|ing|ed)|send|buy|deposit\\w*|wallet|platform|profit\\w*|earn\\w*|returns?|teach|show you|withdraw\\w*|pay|fee|start with|put in|made (me )?(£|\\$|\\d))';

const RULES: Rule[] = [
  { id: 'gift_cards', negatable: true, res: [/\b(buy|get|send|purchase|need|pick up|grab)\b[^.?!]{0,60}\b(gift ?cards?|vouchers?|itunes|google play|steam cards?|apple cards?)\b/i, /\b((gift|steam|apple|itunes|razer) ?cards?|vouchers?)\b[^.?!]{0,60}\b(send|photos?|pics?|pictures?|scratch|the codes?|numbers? on the back)\b/i] },
  { id: 'money_mule', negatable: true, res: [/\b(receive|accept|take|hold)\b[^.?!]{0,60}\b(in|into|to|through) your (bank )?account\b/i, /\b(use|borrow) your (bank |paypal )?account\b/i, /\b(money|funds|payment|transfer)\b[^.]{0,60}\byour account\b[^?!]{0,100}\b(forward|send (it )?(on|to)|transfer (it )?to|keep (some|a little|\d+))/i, /\b(pay|paid|send|sent|deposit|transfer)\b[^.?!]{0,40}\b(in|into|to) your (bank |paypal )?account\b[^?!]{0,100}\b(keep\b|forward|send (the rest|it on|on)\b|pass (it |the rest )?on)/i] },
  { id: 'create_account', negatable: true, res: [/\b(open|create|set ?up|register|make)\b[^.?!]{0,30}\baccount\b[^.?!]{0,30}\b(for me|in your name)\b/i, /\b(send|give|share) me your (log ?in|account details|online banking)\b/i] },
  { id: 'share_details', negatable: true, res: [/\b(send|share|give|tell|text|read|forward|need)\b( me)?[^.?!]{0,40}\b(your (password|pin|passport|driving licen[cs]e|id (card|document)|card (number|details)|log ?in|social security|bank log ?in)|(verification|security|6[- ]digit) code|the code (you|that)[^.?!]{0,20}(got|received|sent))\b/i, /\b(\d[- ]digit|verification|security|one[- ]time) code\b[^?!]{0,90}\b(read|send|tell|text|give|forward)\b( (it|that|them))?( back)?( to)? me\b/i] },
  { id: 'share_details', negatable: true, res: [/\b(text|message|sms)\b[^?!]{0,40}\b(\d|six|four) ?(numbers|digits)\b[^?!]{0,60}\b(read|send|tell|give|forward)\b[^.?!]{0,20}\b(me|us)\b/i] },
  { id: 'card_frozen', overIf: /\b(sorted (it|that|now)|(it'?s|got it|all) (sorted|fixed|unblocked)|working (again|now)|all (good|fine) now)\b/i, res: [/\b(card|bank|account)\b[^.?!]{0,40}\b(frozen|blocked|locked|suspended|restricted|froze)\b/i, /\b(frozen|blocked|froze)\b[^.?!]{0,20}\b(my )?(card|bank|account)\b/i] },
  { id: 'cant_access_card', res: [/\b(can'?t|cannot|can not|unable to|not allowed to|no way to)\b[^.?!]{0,30}\b(access|use|reach|get to|log ?in ?to)\b[^.?!]{0,30}\b(my )?(bank|card|account|money|funds|salary)\b/i] },
  { id: 'release_fee', negatable: true, res: [/\b(customs|clearance|release|processing|courier|delivery|transfer|admin(istration)?|insurance|tax)\b[^.?!]{0,15}\b(fee|charge|duty|payment)\b[^?!]{0,120}\b(parcel|package|inheritance|prize|winnings|funds|money|box|consignment|release|payout)\b/i, /\b(parcel|package|inheritance|prize|consignment|box|trunk|funds|payout|withdraw(al)?)\b[^?!]{0,120}\b(fee|customs|tax|charge)\b/i, /\bpay\b[^.?!]{0,30}\b(clearance|customs)\b[^?!]{0,60}\brelease\b/i] },
  { id: 'travel', res: [/\b(money|send|pay|cost|fee|help|need)\b[^?!]{0,90}\b(to )?(come|travel|fly|get)\b( home)?( and| to)? (to )?(see|visit|be with|meet) you\b/i, /\b(leave (request|fee|application|papers)|travel (fee|cost|documents?)|visa fee)\b/i] },
  { id: 'tickets', negatable: true, res: [/\b(pay|paying|buy|buying|book|booking|send( me)?( the)? money|help( me)? with)\b[^.?!]{0,50}\b(ticket|tickets|flight|flights|airfare|plane fare)\b/i, /\b(flights?|tickets?)\b[^?!]{0,90}\bsend me (your |the )?(half|share|money)\b/i] },
  { id: 'medical', res: [/\b(hospital|clinic|surgeon|doctors?)\b[^.?!]{0,30}\b(won'?t|will not|refus\w*)\b[^.?!]{0,30}\b(operate|treat|admit|see)\b/i, /\b(hospital|medical|surgery|operation|treatment|doctor'?s?)\b[^.?!]{0,30}\b(bill|fee|fees|cost|costs|deposit|money)\b/i, /\bpay (the )?(hospital|surgeon|clinic)\b/i] },
  { id: 'school_fees', res: [/\b(pay(ing)?|send|help( me)? with|need|afford|cover|lend)\b[^.?!]{0,50}\b(school|tuition|college|university|boarding)\b[^.?!]{0,15}\b(fees?|bill)\b/i, /\b(school|tuition|college|university|boarding)\b[^.?!]{0,15}\b(fees?|bill)\b[^?!]{0,80}(\b(due|unpaid|not paid|are ?n'?t paid|not been paid|sent home|expelled|can'?t pay|need|help|send)\b|[£$€]\s?\d)/i] },
  { id: 'recovery', res: [/\b(recover|retrieve|get back|reclaim|trace)\b[^.?!]{0,40}\b(your|the) (lost |stolen )?(money|funds|savings|losses|crypto|investment)\b/i] },
  { id: 'overpayment', res: [/\boverpa(y|id|yment)\b/i, /\b(sent|paid)\b[^.?!]{0,20}\b(too much|extra|more than)\b[^?!]{0,100}\b(send|refund|return)\b/i, /\bsent you\b[^.?!]{0,30}\binstead of\b/i, /\b(accidentally|by mistake|by accident)\b[^.?!]{0,20}\b(sent|paid|transferred)\b[^?!]{0,120}\b(send|refund|return)\b/i] },
  { id: 'emergency_threat', res: [/\bor i(('| wi)?ll)? (will )?(be )?(arrested|detained|deported|jailed|locked up)\b/i, /\b(i'?m|i am|being) (held|stuck|detained) at (the )?(border|airport|customs)\b/i, /\b(holding|detaining) me\b[^?!]{0,100}([£$€]\s?\d|\b\d+ (dollars|pounds|euros)\b|\bmoney\b|\bpay\b)/i, /\b(they('| wi)?ll|or they) (will )?(lock me up|arrest me|deport me|jail me)\b/i] },
  { id: 'borrow', negatable: true, res: [/\b(take|taking|get|apply for)\b( out)?[^.?!]{0,20}\bloan\b/i, /\b(withdraw|take|cash (in|out)|use|draw)\b[^.?!]{0,40}\b(pension|401 ?\(?k\)?|retirement|ira|rrsp)\b/i, /\b(remortgage|sell (your|the) (house|home|car)|borrow (it|the money|some) from)\b/i, /\b(put|move|invest)\b[^.?!]{0,20}\b(your (life )?savings)\b/i] },
  { id: 'crypto', res: [new RegExp(`\\b${DOING}\\b[^?!]{0,100}\\b${COIN}\\b`, 'i'), new RegExp(`\\b${COIN}\\b[^?!]{0,100}\\b${DOING}\\b`, 'i'), /\b(trading (platform|app|account|site|signals?)|invest(ment)? (platform|together|opportunity|app)|teach you (how )?to (trade|invest)|liquidity (pool|mining))\b/i] },

  { id: 'secrecy', res: [/\b(don'?t|do not|please don'?t|better not) (tell|mention|say anything)\b/i, /\b(keep (this|it|us) (a )?(secret|private|between us)|our (little )?secret|between you and me|(they|your (family|kids|children|friends|daughter|son)) (won'?t|will not|wouldn'?t|don'?t) understand)\b/i, /\b(if (the|your) bank asks|tell (the|your) bank (it|that))\b/i] },
  { id: 'urgency', res: [/\b(urgent(ly)?|right now|right away|immediately|asap|as soon as possible|hurry|before (it'?s too late|midnight|tonight|the deadline|the window closes)|today (or|before)|(by|needs? to be) today|no time (left|to))\b/i, /\bor i('?ll| will) (lose|be (stuck|arrested|kicked))\b/i] },
  { id: 'growing_payments', res: [/\b(every week|each week|weekly (payment|amount|deposit)|just one more (payment|time|deposit)|another (payment|deposit)|top ?up (your|the) (account|balance))\b/i] },
  { id: 'cant_meet', unmetOnly: true, res: [/\b(does not|doesn'?t|won'?t|will not) (permit|allow)\b[^.?!]{0,20}\b(video|calls?|visits?|meeting)\b/i, /\b(can'?t|cannot|can not|not able to|unable to|not allowed to|not permitted to)\b[^.?!]{0,30}\b(video|face ?time|meet|call)\b/i, /\b(camera|webcam)\b[^.?!]{0,20}\b(broken|not working|damaged|banned|not allowed)\b/i] },
  { id: 'story_type', unmetOnly: true, res: [/\b(deployed|deployment|military|army base|(on|at) (the )?base|peace ?keeping|un mission|united nations|oil ?rig|offshore|widow(er|ed)?|inheritance|(nurse|doctor|surgeon|engineer|contractor)[^.?!]{0,20}(overseas|abroad)|(working|stationed|posted) (overseas|abroad))\b/i] },
  { id: 'fast_love', unmetOnly: true, res: [/\b(i love you|i'?m (falling )?in love|falling for you|soul ?mate|my (love|queen|king|darling|future (wife|husband))|god (sent|brought) you|meant to be|marry (you|me))\b/i] },
  { id: 'money_request', negatable: true, res: [/\b(can|could|will|would) you\b[^.?!]{0,20}\b(send|pay)\b[^.?!]{0,40}(£|\$|€|\d{2,}|\bmoney\b|\bhalf\b|\bdeposit\b)/i, /\b(can|could|will|would) you\b[^.?!]{0,20}\b(lend|transfer|wire|loan)\b[^.?!]{0,40}(£|\$|€|\d{2,}|\bmoney\b|\bme\b(?! (your|a|an|the|that) (?!money|cash|deposit|loan|few))|\bit\b|\bhalf\b|\bdeposit\b)/i, /\bi need( you to send)?\b[^.?!]{0,30}((£|\$|€)\s?\d|\bmoney\b)/i, /\b(send|transfer|wire|pay|lend)\b[^.?!]{0,30}((£|\$|€)\s?\d|\b\d{2,}\b ?(pounds|dollars|euros)|\bmoney\b)/i, /((£|\$|€)\s?\d[\d,]*|\b\d[\d,]* ?(pounds|dollars|euros)\b)[^.?!]{0,30}(?<!\bno )\b(deposit|to me|for me)\b/i] },
  { id: 'moved_app', unmetOnly: true, res: [/\b((add|message|text|chat with|talk to|find) me on|(let'?s|can we|we should) (move|talk|chat|go) (on|to|over to))\b[^.?!]{0,20}\b(whats ?app|telegram|signal|hangouts|google chat|wickr)\b/i, /\b(whats ?app|telegram|signal)\b[^.?!]{0,30}\b(is better|instead|more private)\b/i] },
];

// Two stories that only show across several messages, so they are read over the whole chat.
const RECOVER = /\b(recov\w*|retr(ie|ei)v\w*|reclaim\w*|claw(ed|ing)? ?(it |them |your \w+ )?back|trac(e|ed|es|ing)|(located|found|secured) (your|the|ur) (lost|stolen|frozen)|reimburs\w*|restitution|(cash|money|funds) (returned|back to you)|(pull|get) (it|that|your money|ur money) (out|back) for (u|you)|(money|cash|funds) is ?n[o']?t gone|(get|getting|got) (back )?(your|the|that|ur|their|there) ([\w$£,]+ ){0,3}?(money|funds|savings|crypto|investment|losses|deposit)( back)?)\b/i;
const OFFERER = /\b(i|we|our|my (team|contact|guy)|agen(t|cy)|firm|team|service|specialists?|experts?|company|department|unit)\b/i;
const LOSS = /\b(lost|loss(es)?|scam\w*|fraud\w*|stolen|savings|funds|money|crypto|bitcoin|invest\w*|wallet|broker|platform)\b|[£$€]\s?\d/i;
const FEE = /\b(fees?|charges?|deposit|up ?front|retainer|payment|pay (us|me|a|the)|cost[s]? (is|of)|tax)\b|[£$€]\s?\d/i;
const NO_FEE = /\b(no|never|without|free of|don'?t (charge|pay|send))\b[^.?!]{0,20}\b(fee|charge|cost|money|anyone|upfront|up front)/i;

const TALK = /\bmy (investments?|portfolio|trades|trading)\b|\b(i|i'?m|im|i'?ve|ive|we|we'?ve|my (uncle|aunt|auntie|cousin|friend|brother|sister|mentor|family|boss|teacher|dad|mum|mom))\b[^.?!]{0,80}\b(inv[es]{1,3}t\w*|investng|trad(e|es|ing|ed)|tradin|gold|crypto\w*|bitcoin|usdt|forex|stocks?|shares|profits?|returns|passive income|side (income|hustle)|extra income|portfolio|the markets?)\b/i;
const INVITE = /\b((let me|i (can|could|will|would|wud)|i'?ll|(i'?m )?happy to|we (can|could)|want me to|stick with me and)\b[^.?!]{0,40}\b(show|teach|guide|help|walk|set|open|start|get you)|\bwant in\b|\bhave a go\b|\b(spot|room) (open )?for (you|one more)\b|(you|u) (could|can|should|might) (try|start|join|open|do)|why don'?t you (try|start|join)|(open|set ?up|create|register|make)\b[^.?!]{0,25}\bac+ou?nt)\b/i;
const TEACHING = /\b(teach (you|u)|the ropes|set (it|you|u) (all )?up)\b/i;
const MONEYISH = /\b(bucks|quid|dollars|pounds|want in|to begin|ac+ou?nt|platform|app|site|link|inv[es]{1,3}t\w*|trad\w*|deposit|small (start|amount|sum|one)|start(ing)? (with )?(small|little)|small to start|little (amount|money|bit)|how (i|we) do it|do the same|same (thing|way)|for you too|too)\b|[£$€]\s?\d/i;
const SENSIBLE = /\b(pension|isa|401 ?k|rrsp|tfsa|workplace|financial advis[eo]r|library|course at)\b/i;

function scanStories(theirs: Message[], bag: FlagBag) {
  const offer = theirs.find((m) => RECOVER.test(m.text) && OFFERER.test(m.text) && !NO_FEE.test(m.text));
  if (offer && theirs.some((m) => LOSS.test(m.text))) {
    const fee = theirs.find((m) => FEE.test(m.text) && !NO_FEE.test(m.text));
    if (fee) {
      bag.add('recovery', 'chat', snippet(offer.text, RECOVER.exec(offer.text)!.index), RECOVER.exec(offer.text)![0]);
      bag.add('recovery', 'chat', snippet(fee.text, FEE.exec(fee.text)!.index));
    }
  }
  const talk = theirs.findIndex((m) => TALK.test(m.text) && !SENSIBLE.test(m.text));
  if (talk < 0) return;
  const invite = theirs.slice(talk).find((m) => INVITE.test(m.text) && (MONEYISH.test(m.text) || TEACHING.test(m.text)) && !SENSIBLE.test(m.text) && !NEGATION.test(m.text.slice(0, INVITE.exec(m.text)!.index)));
  if (!invite) return;
  bag.add('invest_pivot', 'chat', snippet(theirs[talk].text, TALK.exec(theirs[talk].text)!.index));
  bag.add('invest_pivot', 'chat', snippet(invite.text, INVITE.exec(invite.text)!.index), INVITE.exec(invite.text)![0]);
}

/** Words that mean a chat must never be called low concern on the rules alone. */
const SENSITIVE = /[£$€]\s?\d|\b(money|cash|funds|pay(ing|ment|ments|s)?|paid|loan|lend|owe[ds]?|inv[es]{1,3}t\w*|trad(e|es|ed|ing)|platform|ac+ou?nts?|fees?|charges?|transfer\w*|wire|bank|crypto\w*|bitcoin|btc|usdt|forex|returns|profits?|savings|recov\w*|gift ?cards?|vouchers?|secret|between us|don'?t tell|urgent\w*|right now|immediately|asap|hurry|(by|need it|needed) today|today only|before (tonight|midnight)|cash ?app|zelle|venmo|e-?transfer|exchange|put (it |the cash )?in|\d+k|read (it|that) (back|to me))\b/i;
export const mentionsSensitive = (messages: Message[]) => messages.some((m) => SENSITIVE.test(m.text));

const ABOUT_SOMEONE_ELSE = /\bmy (brother|sister|son|daughter|dad|mum|mom|friend|cousin|husband|wife|nephew|niece|uncle|aunt)([’']s)?\b[^.?!]{0,40}$/i;
/** How people sign off to their own family. */
const FAMILY = /\b(love (you|u|ya) (all|kiddo)|kiddo|meant to be (awful|good|nice|bad|lovely|cold|hot|sunny|raining))\b/i;
const NEGATION = /\b(don'?t|do not|never|no need to|not asking you to|without|you don'?t have to|won'?t ask)\b[^.?!,]{0,20}$/i;

function snippet(text: string, at: number): string {
  if (text.length <= 140) return text;
  const start = Math.max(0, at - 50);
  return (start ? '…' : '') + text.slice(start, start + 130).trim() + (start + 130 < text.length ? '…' : '');
}

type Source = FlagHit['from'][number];

export class FlagBag {
  private map = new Map<string, FlagHit>();

  add(id: string, from: Source, quote?: string, phrase?: string) {
    const def = FLAG_BY_ID.get(id);
    if (!def) return;
    let hit = this.map.get(id);
    if (!hit) {
      hit = { id, severity: def.severity, title: def.title, explain: def.explain, quotes: [], phrases: [], from: [] };
      this.map.set(id, hit);
    }
    if (!hit.from.includes(from)) hit.from.push(from);
    if (phrase && hit.phrases.length < 2 && !hit.phrases.includes(phrase)) hit.phrases.push(phrase);
    if (quote && hit.quotes.length < 2 && !hit.quotes.includes(quote)) hit.quotes.push(quote);
  }

  has(id: string) {
    return this.map.has(id);
  }

  from(id: string) {
    return this.map.get(id)?.from ?? [];
  }

  remove(id: string) {
    this.map.delete(id);
  }

  /** A sign that is a warning on its own can be a stop because of what comes with it. */
  escalate(id: string) {
    const hit = this.map.get(id);
    if (hit) hit.severity = 'stop';
  }

  /** Stop flags first, then by how much evidence they have, then catalogue order. */
  list(): FlagHit[] {
    const order = new Map(FLAGS.map((f, i) => [f.id, i]));
    return [...this.map.values()].sort(
      (a, b) =>
        Number(b.severity === 'stop') - Number(a.severity === 'stop') ||
        Number(b.quotes.length > 0) - Number(a.quotes.length > 0) ||
        order.get(a.id)! - order.get(b.id)!,
    );
  }
}

/** A match can stop part way through "£1,500": carry on to the end of the word or number. */
function wholeWords(text: string, index: number, match: string) {
  const rest = /[\p{L}\p{N}]$/u.test(match) ? (/^(?:[\p{L}\p{N}]|[,.](?=\p{N}))*/u.exec(text.slice(index + match.length))?.[0] ?? '') : '';
  return match + rest;
}

export function scanMessages(messages: Message[], met: boolean, bag: FlagBag) {
  const asked = messages.some((x) => x.from !== 'me' && (ASKING.test(x.text) || /\b(send|lend|transfer|wire|zelle|e-?transfer)\b/i.test(x.text)));
  for (const m of messages) {
    if (m.from === 'me') continue;
    for (const rule of RULES) {
      if (rule.unmetOnly && met) continue;
      for (const re of rule.res) {
        const hit = re.exec(m.text);
        if (!hit) continue;
        if (rule.negatable && NEGATION.test(m.text.slice(0, hit.index))) continue;
        if ((rule.id === 'story_type' || rule.id === 'fast_love') && FAMILY.test(m.text)) continue;
        if (rule.id === 'story_type' && ABOUT_SOMEONE_ELSE.test(m.text.slice(0, hit.index))) continue;
        if (rule.overIf?.test(m.text) && !asked) continue;
        bag.add(rule.id, 'chat', snippet(m.text, hit.index), wholeWords(m.text, hit.index, hit[0]).slice(0, 120));
        break;
      }
    }
  }
  scanStories(messages.filter((m) => m.from !== 'me'), bag);
}

/** Flags from the user's own answers and payment log, plus combinations of flags. */
export function applyContext(input: CheckInput, bag: FlagBag, messages: Message[] = []) {
  const met = input.facts.metInPerson === 'yes';

  for (const id of input.asks) if (FLAG_BY_ID.get(id)?.ask) bag.add(id, 'you');
  const asked0 = input.about.askedFor ?? '';
  if (asked0 && !NEGATION.test(asked0)) for (const [id, re] of ASKED_WORDS) if (re.test(asked0)) bag.add(id, 'you');
  if (input.funding.some((f) => RISKY_FUNDING.includes(f))) bag.add('borrow', 'you');
  if (input.facts.movedApps === 'yes' && !met) bag.add('moved_app', 'you');

  const payments = input.payments ?? [];
  if (payments.length >= 2) {
    const p = analysePayments(payments);
    bag.add('payment_history', 'payments', p.message);
    if (p.rising || p.weekly) bag.add('growing_payments', 'payments', p.warnings.join(' '));
    if (p.risky) bag.add('borrow', 'payments');
  }

  const romance = bag.has('fast_love') || bag.has('story_type') || bag.has('cant_meet');
  const asked = bag.has('money_request') || payments.length > 0;
  if (!met && romance && asked) bag.add('romance_money', bag.has('money_request') ? 'chat' : 'payments');

  // Met online and not in person (said, or shown by the chat): any ask for money or a way to it is a warning.
  const unmet = input.facts.metInPerson === 'no';
  const online = !met && (unmet || romance || bag.has('moved_app') || looksOnline(input, messages));
  const ask = findAsk(messages);
  const ticked = [...input.asks, ...(asked0 && !NEGATION.test(asked0) ? ASKED_WORDS.filter(([, re]) => re.test(asked0)).map(([id]) => id) : [])]
    .some((id) => !['secrecy', 'urgency', 'cant_meet', 'story_type', 'fast_love', 'story_mismatch'].includes(id));
  if (online && (ask || ticked)) {
    bag.add('online_ask', ask ? 'chat' : 'you', ask?.quote);
    const worse = aggravator(messages);
    const pressured = !!worse || bag.has('secrecy') || bag.has('urgency') || input.asks.some((a) => a === 'secrecy' || a === 'urgency');
    if (pressured) {
      bag.escalate('online_ask');
      if (worse && ask && worse.quote !== ask.quote) bag.add('online_ask', 'chat', worse.quote);
    }
  }

  // Secrecy and hurry only count around an online relationship, money, or cutting someone off.
  const theirs = messages.filter((m) => m.from !== 'me').map((m) => m.text);
  const context = online || !!ask || ticked || bag.has('money_request') || theirs.some((t) => ISOLATING.test(t));
  for (const id of ['secrecy', 'urgency']) {
    const from = bag.from(id);
    const surprise = id === 'secrecy' && !ask && theirs.some((t) => SURPRISE.test(t));
    if (from.length === 1 && from[0] === 'chat' && (!context || surprise)) bag.remove(id);
  }
}

/** Whether the rules alone may call a chat low concern. Meeting in person relaxes it to real asks and pressure. */
export function needsMoreThanRules(input: CheckInput, messages: Message[], flags: FlagHit[]) {
  if (input.facts.metInPerson === 'yes') return !!findAsk(messages) || flags.some((f) => f.id === 'secrecy' || f.id === 'urgency');
  return mentionsSensitive(messages) || !!findAsk(messages);
}

export function levelFor(flags: FlagHit[]): Level {
  if (flags.some((f) => f.severity === 'stop')) return 'stop';
  return flags.length ? 'caution' : 'low';
}

// Signals clear enough that the AI is not needed, on top of every "stop" flag.
const CLEAR = new Set(['secrecy', 'cant_meet', 'story_type']);
// Someone asking for something that none of the money rules recognised.
const ASKING = /\b((can|could|will|would) you\b[^.?!]{0,30}\b(send|lend|help|pay|transfer|spot|cover|loan)\b|(send|lend|loan|pay|transfer|wire) (me|it to me)\b|help me( out)?\b|i(’|'| a)?m (a bit |really |so )?(short|broke|stuck)\b|i need\b[^.?!]{0,30}\b(money|cash|help|£|\$|€))/i;

export const wordCount = (messages: Message[]) =>
  messages.filter((m) => m.from !== 'me').reduce((n, m) => n + (m.text.match(/\p{L}{2,}/gu)?.length ?? 0), 0);

/** Enough to say anything at all. */
export const judgeable = (messages: Message[], flags: FlagHit[]) => flags.length > 0 || wordCount(messages) >= 8;

/** How sure the rules are on their own. Anything but 'high' is worth a second look by the AI. */
export function confidenceFor(messages: Message[], flags: FlagHit[], met = false): Confidence {
  if (flags.some((f) => f.severity === 'stop' || CLEAR.has(f.id))) return 'high';
  // Met in person, enough to read, and nothing asked or pressed: the rules can answer on their own.
  if (met && !flags.length && wordCount(messages) >= 8 && !findAsk(messages)) return 'high';
  if (wordCount(messages) < 15) return 'low';
  if (flags.length || (met ? !!findAsk(messages) : messages.some((m) => m.from !== 'me' && ASKING.test(m.text)))) return 'medium';
  return 'high'; // an ordinary chat with nobody asking for anything
}

/** The rules on their own, used by the fallback and by tests. */
export function runRules(input: CheckInput, messages: Message[]) {
  const bag = new FlagBag();
  scanMessages(messages, input.facts.metInPerson === 'yes', bag);
  applyContext(input, bag, messages);
  return bag;
}
