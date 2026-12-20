// Checks the AI's draft against the chat, and merges a corrected reply into it. Pure: no model, no database.
import { CLAIMED, missingFact, readByDevice, UNSAFE } from '../shared/evidence.js';
import { maskSecrets } from '../shared/mask.js';
import type { Caught } from '../shared/types.js';
import type { z } from 'zod';
import { type AnalysisSchema, FLAG_IDS } from './ai.js';

export type Draft = z.output<typeof AnalysisSchema>;

export interface Context {
  /** The other person's messages: the only text a quote may come from. */
  quotable: string[];
  /** Everything the chat says, for names, amounts, dates and promises. */
  said: string;
  /** What the device read in the screenshots. Empty when there were none, or it read nothing. */
  device?: string;
  /** Stands in for "[name]" in the AI's words. */
  name?: string;
}

export interface Problem {
  kind: 'quote' | 'flag' | 'promise' | 'fact' | 'unread';
  part: 'red_flags' | 'summary' | 'transcript';
  index: number;
  /** The AI's own words that failed. Shown to the user, never sent back as an instruction. */
  claim: string;
  reason: string;
}

const REASON = {
  quote: 'this quote is not in the chat', flag: 'this is not one of our warning types', promise: 'the chat does not say anything was promised or guaranteed',
  unread: 'your device did not read this line in the screenshot',
};

const space = (s: string) => maskSecrets(s).text.replace(/\s+/g, ' ').trim();
const sentences = (s: string) => s.replace(/\s+/g, ' ').trim().split(/(?<=[.?!])\s+/).filter(Boolean);

/** Exactly in one of the other person's messages, after our masking and whitespace tidying. */
export const quoted = (quote: string, quotable: string[]) => space(quote).length >= 4 && quotable.some((t) => space(t).includes(space(quote)));

/** Why a sentence of the AI's says more than the chat does, or null. */
export function unfounded(text: string, ctx: Context): { kind: 'promise' | 'fact'; reason: string } | null {
  for (const s of sentences(text.replace(/\[name\]/g, ctx.name || 'they'))) {
    if (CLAIMED.some((c) => c.test(s) && !c.test(ctx.said))) return { kind: 'promise', reason: REASON.promise };
    const what = missingFact(s, ctx.said);
    if (what) return { kind: 'fact', reason: `it mentions ${what} that is not in the chat` };
  }
  return null;
}

export function verify(draft: Draft, ctx: Context): Problem[] {
  const out: Problem[] = [];
  draft.red_flags.forEach((f, index) => {
    const add = (kind: Problem['kind'], claim: string, reason: string) => out.push({ kind, part: 'red_flags', index, claim, reason });
    if (!FLAG_IDS.includes(f.flagId)) return add('flag', f.flagId, REASON.flag);
    if (!quoted(f.quote, ctx.quotable)) return add('quote', f.quote, REASON.quote);
    const wrong = unfounded(f.explanation ?? '', ctx);
    if (wrong) add(wrong.kind, f.explanation!, wrong.reason);
  });
  sentences(draft.summary).forEach((s, index) => {
    const wrong = unfounded(s, ctx);
    if (wrong) out.push({ kind: wrong.kind, part: 'summary', index, claim: s, reason: wrong.reason });
  });
  if (ctx.device) draft.transcript.forEach((t, index) => {
    if (!readByDevice(maskSecrets(t.text).text, ctx.device!)) out.push({ kind: 'unread', part: 'transcript', index, claim: t.text, reason: REASON.unread });
  });
  return out;
}

/** A short, harmless form of the AI's words for the screen. */
function shown(claim: string, name?: string) {
  const s = space(claim.replace(/\[name\]/g, name || 'they'));
  if (!s || UNSAFE.test(s)) return '(wording not shown)';
  return s.length > 80 ? `${s.slice(0, 77).trim()}…` : s;
}

/**
 * Puts the corrected items in place of the failed ones. Only failed items can change: a warning that
 * passed in the draft stays whatever the correction says, and the correction cannot bring new ones.
 * Without a correction, every failed item is set aside.
 */
export function merge(draft: Draft, fixed: Draft | null, problems: Problem[], ctx: Context): { draft: Draft; caught: Caught[] } {
  const flags: (Draft['red_flags'][number] | null)[] = [...draft.red_flags];
  const transcript = [...draft.transcript];
  // A corrected reply repeating a warning that already passed has not fixed anything.
  const failed = new Set(problems.filter((p) => p.part === 'red_flags').map((p) => p.index));
  const same = (a: Draft['red_flags'][number], b: Draft['red_flags'][number]) => a.flagId === b.flagId && space(a.quote) === space(b.quote);
  const used = new Set<number>();
  (fixed?.red_flags ?? []).forEach((f, n) => { if (draft.red_flags.some((d, i) => !failed.has(i) && same(d, f))) used.add(n); });
  const usedLines = new Set<string>(draft.transcript.map((t) => space(t.text)));
  const unread = problems.filter((p) => p.kind === 'unread').map((p) => space(p.claim));
  const caught = problems.map((p): Caught => {
    let ok = false;
    if (p.part === 'red_flags') {
      const old = draft.red_flags[p.index];
      const wording = p.kind === 'fact' || p.kind === 'promise';
      const i = (fixed?.red_flags ?? []).findIndex((f, n) => !used.has(n) && FLAG_IDS.includes(f.flagId) && quoted(f.quote, ctx.quotable) &&
        (p.kind === 'quote' ? f.flagId === old.flagId : p.kind === 'flag' ? space(f.quote) === space(old.quote) : same(f, old)) &&
        (!wording || (!!f.explanation?.trim() && !unfounded(f.explanation, ctx))));
      ok = i >= 0;
      if (ok) used.add(i);
      // A wrong explanation costs only the explanation: its quote is real, so the warning stays.
      if (wording) flags[p.index] = { ...old, explanation: ok ? fixed!.red_flags[i].explanation : '' };
      else flags[p.index] = ok ? fixed!.red_flags[i] : null;
    } else if (p.part === 'summary') {
      ok = !!fixed?.summary.trim() && !unfounded(fixed.summary, ctx);
    } else {
      const line = (fixed?.transcript ?? []).find((t) => t.speaker === transcript[p.index].speaker && !usedLines.has(space(t.text)) && readByDevice(maskSecrets(t.text).text, ctx.device!));
      ok = !!line;
      if (line) { usedLines.add(space(line.text)); transcript[p.index] = line; }
    }
    // A line the device did not read is shown only in its own closed section, never repeated here.
    const claim = unread.some((t) => t.includes(space(p.claim))) ? '(a line only the AI read)' : shown(p.claim, ctx.name);
    return { claim, why: p.reason, outcome: ok ? 'fixed' : 'set_aside' };
  });
  return { draft: { ...draft, red_flags: flags.filter((f) => !!f), transcript }, caught };
}
