// The timeline keeps what was asked for, and the AI may not add names, amounts or dates of its own.
import { describe, expect, it } from 'vitest';
import { runCheck } from '../server/check';
import { cleanAi } from '../shared/evidence';
import type { Analyzer } from '../server/ai';
import type { CheckInput } from '../shared/types';

// The fictional chat in the demo video.
const DAYS: [string, ['them' | 'me', string][]][] = [
  ['Day 1', [['them', 'Hi Margaret, I saw your photo of the garden. Lovely roses!'], ['me', 'Thank you Daniel. They took me all summer.'],
    ['them', 'I work offshore on an oil rig, so I really miss a garden.'], ['them', 'Can we chat here? I am not on Facebook much.'], ['me', 'Of course.'],
    ['them', 'Good night. Talking to you was the best part of my day.']]],
  ['Day 3', [['them', 'Good morning. I have never felt this close to anyone.'], ['me', 'That is a sweet thing to say.'],
    ['them', 'Could you do me a small favour? Can you send me £20 for phone credit so we can keep talking?'], ['me', 'All right, just this once.'],
    ['them', 'You are an angel. My camera is broken on the rig, so no video calls for now.']]],
  ['Day 5', [['them', 'My uncle taught me crypto trading and I made £4,000 this week.'],
    ['them', 'I can help you open an account on the trading app. Start with £500.'],
    ['them', 'The window closes on Friday, so we need to be quick.'], ['them', 'Please keep this between us. Your family would not understand.'],
    ['me', 'I am not sure. Can I think about it?']]],
];
const chatText = DAYS.map(([day, lines]) => `— ${day} —\n${lines.map(([who, t]) => `${who === 'me' ? 'Me' : 'Them'}: ${t}`).join('\n')}`).join('\n');
const input = (text = chatText): CheckInput => ({ chatText: text, about: { name: 'Daniel' }, facts: { metInPerson: 'no' }, asks: [], funding: [] });

/** What the AI added on the recording of 20 December: feelings, hurry and moving apps. */
const ai = (extra: Partial<Awaited<ReturnType<Analyzer>>> = {}): Analyzer => async () => ({
  transcript: [],
  red_flags: [
    { flagId: 'fast_love', quote: 'I have never felt this close to anyone.' },
    { flagId: 'urgency', quote: 'The window closes on Friday, so we need to be quick.' },
    { flagId: 'moved_app', quote: 'Can we chat here? I am not on Facebook much.' },
  ],
  ...extra,
});

describe('the timeline', () => {
  for (const [name, analyzer] of [['rules alone', null], ['with the AI', ai()]] as const) {
    it(`keeps both money requests of the demo chat, with their days (${name})`, async () => {
      const { story } = await runCheck({ ...input(), askAI: true }, analyzer);
      const steps = story.timeline;
      expect(steps.find((s) => s.quote.includes('£20'))?.when).toBe('Day 3');
      expect(steps.find((s) => s.quote.includes('£500'))?.when).toBe('Day 5');
      expect(steps.filter((s) => s.quote.includes('£20'))).toHaveLength(1);
      expect(steps.some((s) => s.what === 'asks you to keep it quiet')).toBe(true);
      expect(steps.length).toBeLessThanOrEqual(7);
      const days = steps.map((s) => Number(s.when.replace('Day ', '')));
      expect(days).toEqual([...days].sort((a, b) => a - b));
    });
  }

  it('never drops the move to another app when there are too many steps', async () => {
    const { story } = await runCheck({ ...input(), askAI: true }, ai());
    expect(story.timeline.map((s) => s.what)).toContain('wants to move to another app');
    expect(story.timeline).toHaveLength(7);
  });
});

describe('names, amounts and dates the chat does not have', () => {
  const plain = 'Them: I work offshore on an oil rig.\nThem: Can you send me £20 for phone credit today?';
  const kept = 'He says he works offshore on an oil rig and asks for £20 of phone credit.';
  const check = (text: string, summary: string, why = '') => runCheck({ ...input(text), askAI: true }, async () => ({
    transcript: [], summary, red_flags: [{ flagId: 'money_request', quote: 'Can you send me £20', explanation: why }],
  }));

  it.each([
    'He commented on her photo on Facebook.',
    'He asked her to move to WhatsApp.',
    'He now wants £350 more from her.',
    'He wants it by March.',
    'He needs the money before Tuesday.',
    'He says his friend Robert will collect it.',
    'Robert asked her for the money.',
    'He will need it for three weeks.',
  ])('drops “%s”', async (sentence) => {
    expect(cleanAi(`${kept} ${sentence}`, 600, `${plain} Daniel`)).toBe(kept);
    const r = await check(plain, `${kept} ${sentence}`, sentence);
    expect(r.story.summary).not.toContain(sentence);
    expect(r.flags.find((f) => f.id === 'money_request')!.why).not.toContain(sentence);
  });

  it('keeps them when the chat says them', () => {
    const said = 'He asked Daniel’s friend Robert to use Facebook and wants £20 by Tuesday.';
    expect(cleanAi(said, 600, `${plain}\nThem: My friend Robert is on Facebook, send it by Tuesday. Daniel`)).toBe(said);
  });

  it('keeps an ordinary sentence and the contact’s name', () => {
    const said = 'Daniel says he is far away. Requests for money started quickly. The AI cannot confirm this.';
    expect(cleanAi(said, 600, `${plain} Daniel`)).toBe(said);
  });
});
