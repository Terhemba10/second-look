import { parseChat } from '../shared/chat.js';
import { applyContext, FlagBag, levelFor, scanMessages } from '../shared/detect.js';
import { maskSecrets } from '../shared/mask.js';
import type { CheckInput, CheckResult, Message } from '../shared/types.js';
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

/**
 * The rules always run. The AI can only ADD flags from the fixed catalogue: it cannot remove a flag,
 * lower the level, or put its own words on screen. That is the main defence against a chat that
 * contains instructions aimed at the AI.
 */
export async function runCheck(input: CheckInput, analyzer: Analyzer | null): Promise<CheckResult> {
  const { clean, found } = maskInput(input);
  const notes: string[] = [];
  const met = clean.facts.metInPerson === 'yes';
  const images = clean.images ?? [];

  let messages: Message[] = parseChat(clean.chatText, clean.about.name);
  const bag = new FlagBag();
  scanMessages(messages, met, bag);

  let usedAI = false;
  let fallbackReason: string | undefined;
  if (analyzer && (messages.length || images.length)) {
    try {
      const names = [clean.about.name ?? '', ...messages.filter((x) => x.from !== 'me').map((x) => x.name ?? '')].filter(Boolean);
      const sent = messages.map((x) => ({ from: x.from, text: stripIdentifiers(x.text, names) }));
      const out = await analyzer({ input: clean, messages: sent });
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
  let level = levelFor(flags);

  if (images.length && !usedAI) {
    notes.push('I could not read your screenshots this time. Paste the words as text for a fuller check.');
    if (level === 'low') level = 'caution';
  }
  if (!messages.length && !images.length) notes.push('You did not add a conversation, so I only checked your answers.');
  if (!met) notes.push('You have not met in person. Do not send money until you have.');

  return { level, flags, notes, usedAI, fallbackReason, masked: found, messages };
}
