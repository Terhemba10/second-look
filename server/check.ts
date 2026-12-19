import { parseChat } from '../shared/chat.js';
import { applyContext, confidenceFor, FlagBag, judgeable, levelFor, runRules, scanMessages } from '../shared/detect.js';
import { maskSecrets } from '../shared/mask.js';
import type { Blocked, CheckInput, CheckResult, Message } from '../shared/types.js';
import { type Analyzer, stripIdentifiers, verifiedQuote } from './ai.js';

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
      wallet: a.wallet, phone: a.phone, business: m(a.business),
    },
    payments: input.payments?.map((p) => ({ ...p, purpose: m(p.purpose) ?? '', method: m(p.method) ?? '' })),
  };
  return { clean, found: [...found] };
}

/** A picture may only be read by the AI if the user said so and there are no words to go on. */
const picturesFor = (input: CheckInput) => (input.imageConsent && !input.chatText.trim() ? (input.images ?? []) : []);

/** What the rules make of it on their own, and so whether the AI is wanted at all. */
export function assess(input: CheckInput) {
  const { clean } = maskInput(input);
  const messages = parseChat(clean.chatText, clean.about.name);
  const flags = runRules(clean, messages).list();
  const needsAI = picturesFor(clean).length > 0 ||
    (messages.length > 0 && judgeable(messages, flags) && confidenceFor(messages, flags) !== 'high');
  return { needsAI };
}

/**
 * The rules always run. The AI can only ADD flags from the fixed catalogue: it cannot remove a flag,
 * lower the level, or put its own words on screen. That is the main defence against a chat that
 * contains instructions aimed at the AI.
 */
export async function runCheck(input: CheckInput, analyzer: Analyzer | null, reason?: { code: Blocked; text: string }): Promise<CheckResult> {
  const { clean, found } = maskInput(input);
  const notes: string[] = [];
  const met = clean.facts.metInPerson === 'yes';
  const images = picturesFor(clean);

  let messages: Message[] = parseChat(clean.chatText, clean.about.name);
  const bag = new FlagBag();
  scanMessages(messages, met, bag);

  let usedAI = false;
  let fallbackReason: string | undefined;
  if (analyzer && assess(input).needsAI) {
    try {
      const names = [clean.about.name ?? '', ...messages.filter((x) => x.from !== 'me').map((x) => x.name ?? '')].filter(Boolean);
      const sent = messages.map((x) => ({ from: x.from, text: stripIdentifiers(x.text, names) }));
      const out = await analyzer({ input: { ...clean, images }, messages: sent });
      usedAI = true;
      if (images.length) {
        const transcript: Message[] = out.transcript.map((t) => ({ from: t.from, text: maskSecrets(t.text).text }));
        scanMessages(transcript, met, bag);
        messages = [...messages, ...transcript];
      }
      const theirs = messages.filter((x) => x.from !== 'me').map((x) => x.text);
      // The AI saw the stripped text, so a quote may contain "[name]".
      const theirText = [...theirs, ...theirs.map((t) => stripIdentifiers(t, names))];
      for (const f of out.findings) {
        const quote = verifiedQuote(f.quote, theirText);
        if (quote) bag.add(f.flagId, 'ai', quote);
      }
    } catch (err) {
      // Only our own short messages reach the screen, never a parser or library error.
      fallbackReason = err instanceof Error && err.message.startsWith("The AI") ? err.message : "The AI check failed";
    }
  }

  applyContext(clean, bag);
  const flags = bag.list();
  const merged = levelFor(flags); // the AI can only have added flags, so this is never below the rules alone
  const confidence = confidenceFor(messages, flags);

  // Never show a verdict that nothing was able to judge.
  let level: CheckResult['level'] = merged;
  if (!judgeable(messages, flags)) level = 'unchecked';
  else if (!usedAI && merged !== 'stop' && confidence !== 'high') level = 'partial';

  if (images.length && !usedAI) notes.push('I could not read your picture this time.');
  if (!messages.length && !images.length) notes.push('You did not add a conversation, so I only checked your answers.');
  if (!met) notes.push('You have not met in person. Do not send money until you have.');

  const wanted = level === 'partial' || level === 'unchecked';
  return {
    level, soFar: level === 'partial' ? merged : undefined, confidence, flags, notes, usedAI,
    reason: wanted && !usedAI ? (reason?.code ?? (fallbackReason ? 'unavailable' : undefined)) : undefined,
    fallbackReason: wanted && !usedAI ? (reason?.text ?? fallbackReason) : undefined,
    masked: found, messages,
  };
}
