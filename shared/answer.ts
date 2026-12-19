// Answers typed questions from the result on screen and our own written pages. No AI is used.
import { nextSteps } from './advice';
import { FLAGS } from './flags';
import { FACE_SWAP_WARNING } from './links';
import type { CheckResult } from './types';

/** A short single line that reads like a question to us, not like a pasted conversation. */
export function looksLikeQuestion(text: string) {
  const t = text.trim();
  if (t.includes('\n') || t.length > 200 || /^[^:?]{1,30}:\s/.test(t)) return false;
  return /\?$/.test(t) || /^(what|why|how|is|are|can|could|should|do|does|will|who|where|help)\b/i.test(t);
}

const TOPICS: [RegExp, string][] = [
  [/gift ?card|voucher|steam card/i, 'gift_cards'],
  [/crypto|bitcoin|usdt|trading|invest/i, 'crypto'],
  [/frozen|blocked (card|account)/i, 'card_frozen'],
  [/recover|get (my|the) money back/i, 'recovery'],
];

export function answer(question: string, result: CheckResult | null): string[] {
  const q = question.toLowerCase();
  if (/video|facetime|on camera|face.?swap|deepfake/.test(q)) return [FACE_SWAP_WARNING];
  if (/store|keep|save|privacy|delete|who (can )?see|my data/.test(q)) {
    return ['Your screenshots are never stored by us. They go to Google’s AI only if you say yes. Past results are kept on this device and you can delete them from the menu. The Privacy page says more.'];
  }
  if (/report|police|helpline|phone number|who do i (call|tell)|already (sent|paid)/.test(q)) {
    return ['If you have sent money, call your bank now using the number on your card. “Helplines” in the menu lists where to report it in your country.'];
  }
  if (result && /scam|real|genuine|trust|lying|safe|legit/.test(q)) {
    const found = [...result.flags, ...result.general].slice(0, 3).map((f) => f.title);
    return [
      'I cannot verify who anyone is, so I can’t answer that for certain.',
      found.length ? `What I found: ${found.join('; ')}. Treat these as reasons to stop and check.` : 'I found no common warning signs in what you showed me. That does not prove who they are.',
    ];
  }
  if (result && /what (should|do|can) i|what now|next|should i (send|pay|do|reply)/.test(q)) {
    return nextSteps(result.level, [...result.flags, ...result.general], '', result.story.amount);
  }
  const topic = TOPICS.find(([re]) => re.test(q));
  const flag = topic && FLAGS.find((f) => f.id === topic[1]);
  if (flag) return [`${flag.title}. ${flag.explain}`];
  return ['I can only check a conversation you are unsure about and explain what I found. I am not a general assistant. Send a screenshot or paste the chat, or open “Learn” in the menu.'];
}
