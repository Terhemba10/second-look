import { dayLabel, parseChat } from '../shared/chat.js';
import { applyContext, confidenceFor, FlagBag, judgeable, levelFor, needsMoreThanRules, runRules, scanMessages } from '../shared/detect.js';
import { maskSecrets } from '../shared/mask.js';
import type { Blocked, Caught, CheckInput, CheckResult, FlagHit, How, Message, TranscriptLine } from '../shared/types.js';
import type { z } from 'zod';
import { questions, whyHere } from '../shared/advice.js';
import { cleanAi, findQuote, norm, readByDevice } from '../shared/evidence.js';
import { amounts, buildStory, claimsIn } from '../shared/story.js';
import { AnalysisSchema, type AiInput, type Analyzer, stripIdentifiers } from './ai.js';
import { type Context, type Draft, merge, verify } from './verify.js';

export interface Fix {
  /** Whether there is room for the correction call (it counts towards the day's total for everyone). */
  mayCorrect?: () => Promise<boolean>;
  timeoutMs?: number;
}

/** The function is cut off at 60 seconds, so both calls have to fit inside this. */
const BUDGET_MS = 55_000;

/** Masks every free-text field. Returns a copy that is safe to store or send onwards. */
export function maskInput(input: CheckInput) {
  const found = new Set<string>();
  const m = (s?: string) => {
    if (!s) return s;
    const r = maskSecrets(s);
    r.found.forEach((f) => found.add(f));
    return r.text;
  };
  const a = input.about;
  const clean: CheckInput = {
    ...input,
    chatText: m(input.chatText) ?? '',
    about: {
      ...a, name: m(a.name), username: m(a.username), email: m(a.email), website: m(a.website),
      location: m(a.location), job: m(a.job), howMet: m(a.howMet), askedFor: m(a.askedFor),
      wallet: a.wallet, phone: a.phone, business: m(a.business),
    },
    payments: input.payments?.map((p) => ({ ...p, purpose: m(p.purpose) ?? '', method: m(p.method) ?? '' })),
  };
  return { clean, found: [...found] };
}

/** Screenshots go to the AI only with the user's permission. */
export const picturesFor = (input: CheckInput) => (input.imageConsent ? (input.images ?? []) : []);

/** Whether the AI is wanted: to read screenshots, on request, or because the rules are unsure. */
export function assess(input: CheckInput) {
  const { clean } = maskInput(input);
  const messages = parseChat(clean.chatText, clean.about.name);
  const flags = runRules(clean, messages).list();
  // A chat the rules would otherwise call low, but that touches money or pressure, is worth asking about.
  const met = clean.facts.metInPerson === 'yes';
  const wouldCap = levelFor(flags) === 'low' && needsMoreThanRules(clean, messages, flags);
  const needsAI = picturesFor(clean).length > 0 || (!!clean.askAI && messages.length > 0) || wouldCap ||
    (messages.length > 0 && judgeable(messages, flags) && confidenceFor(messages, flags, met) !== 'high');
  return { needsAI };
}

/** Keeps only quotes that are really in what was read, and says who spoke them. */
function ground(flags: FlagHit[], messages: Message[], theirName: string) {
  const red: FlagHit[] = [];
  const general: FlagHit[] = [];
  const theirs = messages.filter((m) => m.from !== 'me');
  for (const f of flags) {
    const quotes: string[] = [];
    const speakers: string[] = [];
    for (const raw of f.from.includes('chat') || f.from.includes('ai') ? f.quotes : []) {
      for (const m of theirs) {
        const found = findQuote(raw, m.text);
        if (!found) continue;
        if (!quotes.some((q) => norm(q).includes(norm(found)) || norm(found).includes(norm(q)))) {
          quotes.push(found);
          speakers.push(m.name && !/^them$/i.test(m.name) ? m.name : m.from === 'them' ? theirName : '');
        }
        break;
      }
    }
    if (quotes.length) red.push({ ...f, quotes, speakers, why: f.why || whyHere(f, speakers[0] || theirName || 'they') });
    else general.push({ ...f, quotes: [], phrases: [] });
  }
  return { red, general };
}

/**
 * The rules always run. The AI can only ADD flags from the fixed catalogue: it cannot remove a flag,
 * lower the level, or put its own words on screen. That is the main defence against a chat that
 * contains instructions aimed at the AI.
 */
export async function runCheck(input: CheckInput, analyzer: Analyzer | null, reason?: { code: Blocked; text: string }, fix: Fix = {}): Promise<CheckResult> {
  const started = Date.now();
  const { clean, found } = maskInput(input);
  const notes: string[] = [];
  const met = clean.facts.metInPerson === 'yes';
  const images = picturesFor(clean);
  const typed: Message[] = parseChat(clean.chatText, clean.about.name);
  const names = [clean.about.name ?? '', ...typed.filter((x) => x.from !== 'me').map((x) => x.name ?? '')].filter((n) => n && !/^them$/i.test(n));

  /** The checker, then at most one correction call, then the checker's merge. */
  async function checkDraft(draft: Draft, first: AiInput) {
    const name = clean.about.name?.trim() || names[0] || (images.length ? maskSecrets(draft.other_name).text.slice(0, 40) : '');
    const device = images.length ? clean.chatText.trim() : '';
    const lines = images.length ? draft.transcript.map((t) => ({ from: t.speaker, text: maskSecrets(t.text).text })) : [];
    const heard = [...lines.filter((l) => !device || readByDevice(l.text, device)), ...typed];
    const theirs = heard.filter((x) => x.from !== 'me').map((x) => x.text);
    const context: Context = {
      quotable: [...theirs, ...theirs.map((t) => stripIdentifiers(t, names))],
      said: `${clean.chatText} ${heard.map((x) => x.text).join(' ')} ${typed.map((x) => `${x.day ?? ''} ${x.name ?? ''}`).join(' ')} ${draft.transcript.map((t) => t.day).join(' ')} ${name}`,
      device: device || undefined,
      name,
    };
    const problems = verify(draft, context);
    if (!problems.length) return { draft, caught: undefined, correction: 'not_needed' as const };

    let fixed: Draft | null = null;
    let step: How['correction'] = 'skipped';
    const timeoutMs = fix.timeoutMs ?? Math.min(20_000, BUDGET_MS - (Date.now() - started));
    if (timeoutMs > 0 && (fix.timeoutMs !== undefined || timeoutMs >= 5_000) && (await fix.mayCorrect?.() ?? true)) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const reply = await Promise.race([
          analyzer!({ ...first, correct: { draft, problems: problems.map((p) => ({ item: `${p.part}[${p.index}]`, reason: p.kind === 'fact' ? 'it mentions something that is not in the chat' : p.reason })), timeoutMs } }),
          new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('The AI took too long to answer')), timeoutMs); }),
        ]);
        fixed = AnalysisSchema.parse(reply);
        step = 'ran';
      } catch {
        step = 'failed'; // the first reply is used, with the failing items dropped
      } finally {
        clearTimeout(timer);
      }
    }
    return { ...merge(draft, fixed, problems, context), correction: step };
  }

  let out: z.output<typeof AnalysisSchema> | undefined;
  let fallbackReason: string | undefined;
  let request: AiInput | undefined;
  if (analyzer && assess(input).needsAI) {
    try {
      const sent = typed.map((x) => ({ from: x.from, text: stripIdentifiers(x.text, names) }));
      request = { input: { ...clean, images }, messages: sent };
      out = AnalysisSchema.parse(await analyzer(request));
    } catch (err) {
      // Only our own short messages reach the screen, never a parser or library error.
      fallbackReason = err instanceof Error && err.message.startsWith("The AI") ? err.message : 'The AI check failed';
    }
  }
  const usedAI = !!out;
  let checked: Caught[] | undefined;
  let correction: How['correction'];
  if (out && request) ({ draft: out, caught: checked, correction } = await checkDraft(out, request));

  const theirName = clean.about.name?.trim() || (images.length ? maskSecrets(out?.other_name ?? '').text.slice(0, 40) : '') || names[0] || '';
  const transcript: TranscriptLine[] = images.length && out
    ? out.transcript.slice(0, 300).map((t) => ({ speaker: t.speaker, text: maskSecrets(t.text).text, time: t.time.slice(0, 30) }))
    : [];
  // The AI's day for each message; where it left one out, the device's reading of the same message.
  let last = '';
  const days = transcript.map((t, i) => {
    const key = norm(t.text).slice(0, 24);
    const said = dayLabel(`— ${out!.transcript[i].day ?? ''} —`);
    return (last = said || (key && typed.find((m) => norm(m.text).includes(key))?.day) || last);
  });
  const read: (Message & { time?: string })[] = transcript.map((t, i) => ({
    from: t.speaker, name: t.speaker === 'them' ? theirName || undefined : undefined, text: t.text, time: t.time, day: days[i] || undefined,
  }));

  // A line the device did not read is set aside: it takes no part in the check. When the device read
  // nothing at all, the AI's reading is all there is, and it is marked as unverified.
  const unverified = transcript.length > 0 && !clean.chatText.trim();
  const seen = read.map((m) => unverified || readByDevice(m.text, clean.chatText));
  const aiOnly = transcript.filter((_, i) => !seen[i]);
  const kept = transcript.filter((_, i) => seen[i]);
  const matched = read.filter((_, i) => seen[i]);

  // The rules look at what the AI read AND at what the device read, so neither can hide a sign from them.
  const bag = new FlagBag();
  scanMessages(matched, met, bag);
  scanMessages(typed, met, bag);
  const messages = matched.length && !(aiOnly.length && typed.length) ? matched : typed;
  const all = [...matched, ...typed];
  const theirs = all.filter((x) => x.from !== 'me').map((x) => x.text);
  const inTheirs = (quote: string) => theirs.map((t) => findQuote(quote, t)).find(Boolean) ?? undefined;

  const said = `${clean.chatText} ${all.map((m) => `${m.day ?? ''} ${m.name ?? ''} ${m.text}`).join(' ')} ${theirName}`; // what the chat itself says
  let dropped = 0;
  for (const f of out?.red_flags ?? []) {
    // The AI saw names stripped out of typed text, so a quote may contain "[name]".
    const stripped = theirs.find((t) => findQuote(f.quote, stripIdentifiers(t, names)));
    const quote = inTheirs(f.quote) ?? stripped;
    if (!quote) { dropped++; continue; } // an invented quote drops the flag
    bag.add(f.flagId, 'ai', quote);
  }

  if (dropped) console.log('ai-quotes-dropped', `${dropped} of ${out!.red_flags.length}`);
  applyContext(clean, bag, all);
  const hits = bag.list();
  const grounded = ground(hits, all, theirName);
  const { general } = grounded;
  const flags = unverified
    ? grounded.red.map((f) => ({ ...f, speakers: f.speakers!.map((s) => `${s || 'them'} (unverified: read by the AI)`) }))
    : grounded.red;
  const merged = levelFor(hits); // the AI can only have added flags, so this is never below the rules alone
  const confidence = confidenceFor(all, hits, met);

  // Never show a verdict that nothing was able to judge.
  let level: CheckResult['level'] = merged;
  if (!judgeable(all, hits)) level = 'unchecked';
  else if (!usedAI && merged !== 'stop' && confidence !== 'high') level = 'partial';

  // Without the AI, the rules alone never call a chat low concern when it touches money or pressure,
  // or when the device could not read the screenshot well.
  let partialWhy: string | undefined;
  if (!usedAI && level !== 'stop') {
    if (clean.fromPictures && clean.lowRead) partialWhy = 'Your device could not read the screenshot clearly, and the AI did not look at it.';
    else if (merged === 'low' && needsMoreThanRules(clean, all, hits)) partialWhy = 'The chat mentions money, an account or pressure, and only my rules looked at it. I will not call that low concern.';
    if (partialWhy && level === 'low') level = 'partial';
  }

  if (aiOnly.length && level === 'low') {
    level = 'partial';
    partialWhy = 'The AI read lines that your device did not, so I will not call this low concern.';
  }

  if (!messages.length && !input.images?.length && !clean.fromPictures) notes.push('You did not add a conversation, so I only checked your answers.');
  if (!met) notes.push('You have not met in person. Do not send money until you have.');

  const built = buildStory(messages, flags, { name: theirName, platform: clean.platform, speakers: read.length > 0 || typed.some((m) => m.from !== 'unknown') });
  const claims = claimsIn(messages);
  const aiQuestions = (out?.questions_to_ask ?? []).map((q) => cleanAi(q, 200, said)).filter((q) => q.endsWith('?') && !q.includes('[') && !/video/i.test(q)).slice(0, 2);
  const story = {
    summary: built.summary, // our own words: the AI's can add a gender, a reason or a purpose the chat lacks
    timeline: built.timeline,
    claims,
    amount: amounts(messages).at(-1) ?? '',
    questions: aiQuestions.length === 2 ? [...aiQuestions, questions(flags, claims)[2]] : questions(flags, claims),
    reassuring: level === 'low' ? (out?.reassuring_points ?? []).flatMap((r) => {
      const quote = all.map((m) => findQuote(r.quote, m.text)).find(Boolean);
      const point = cleanAi(r.point, 160, said);
      return quote && point ? [{ point, quote }] : [];
    }).slice(0, 2) : [],
    unknowns: [],
  };

  // Never let a rating that rests on the answers look as if the screenshot or chat produced it.
  const quoted = levelFor(flags);
  const fromAnswers = level === 'caution' || level === 'stop'
    ? !flags.length ? 'all' as const : quoted !== level ? 'strongest' as const : undefined
    : undefined;

  const sentPictures = images.length > 0 && usedAI;
  const wanted = level === 'partial' || level === 'unchecked';
  return {
    level, soFar: level === 'partial' ? merged : undefined, partialWhy, fromAnswers, confidence, flags, general, story, notes, usedAI,
    how: {
      read: sentPictures ? 'gemini' : clean.fromPictures || input.images?.length ? (clean.chatText.trim() ? 'device' : 'failed') : typed.length ? 'typed' : 'none',
      rules: flags.length,
      ai: usedAI ? 'ran' : reason ? 'unavailable' : fallbackReason ? 'busy' : level === 'unchecked' ? 'too_little' : 'not_needed',
      correction,
    },
    checked: checked?.length ? checked : undefined,
    transcript: kept.length ? kept : undefined,
    aiOnly: aiOnly.length ? aiOnly : undefined,
    unverified: unverified || undefined,
    reason: wanted && !usedAI ? (reason?.code ?? (fallbackReason ? 'unavailable' : undefined)) : undefined,
    fallbackReason: wanted && !usedAI ? (reason?.text ?? fallbackReason) : undefined,
    masked: found, messages,
  };
}
