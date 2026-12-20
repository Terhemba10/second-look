// Chat headers are not messages, day separators date the timeline, and the AI may not add a promise
// that is not in the chat.
import { describe, expect, it } from 'vitest';
import { runCheck } from '../server/check';
import { parseChat } from '../shared/chat';
import { cleanAi } from '../shared/evidence';
import { buildStory } from '../shared/story';
import type { CheckInput, FlagHit } from '../shared/types';
import { bySide, tidyOcr } from '../src/lib/ocr';

/** A line as the reader reports it, on a picture 780 wide. */
const at = (text: string, x0: number, x1: number, y0: number) => ({ text, x0, x1, y0, y1: y0 + 30 });
const SHOT = [
  at('19:12 5G', 32, 750, 12),
  at('‹ Daniel', 30, 190, 62),
  at('Day 1', 345, 435, 140),
  at('Hi Margaret, I saw your photo 19:12', 40, 520, 215),
  at('Thank you Daniel. 19:15', 300, 740, 310),
  at('Day 3', 345, 435, 400),
  at('Can you send me £20? 08:18', 40, 500, 480),
];
const input = (chatText: string): CheckInput => ({ chatText, about: { name: 'Daniel' }, facts: { metInPerson: 'no' }, asks: [], funding: [] });

describe('reading a screenshot on the device', () => {
  it('leaves out the status bar and contact name, and keeps the day lines on their own', () => {
    const out = tidyOcr(bySide(SHOT, 780)!, 90);
    expect(out).not.toMatch(/Daniel Day|‹|5G/);
    expect(out.split('\n')).toEqual(['— Day 1 —', 'Them: Hi Margaret, I saw your photo', 'Me: Thank you Daniel.', '— Day 3 —', 'Them: Can you send me £20?']);
  });

  it('does the same when only one side is showing', () => {
    const one = SHOT.filter((l) => !l.text.startsWith('Thank'));
    const out = bySide(one, 780)!;
    expect(out).not.toMatch(/‹|5G|Me:|Them:/);
    expect(out.split('\n')[0]).toBe('— Day 1 —');
  });

  it('takes off a message time whose zero was read as a letter', () => {
    expect(tidyOcr('Can you send me money so we can talk? os:18', 90)).toBe('Can you send me money so we can talk?');
    expect(tidyOcr('Please send me the 1500 today', 90)).toContain('1500');
  });

  it('keeps a short first message in a cropped picture', () => {
    const cropped = [at('Hello dear', 40, 220, 10), at('Hi', 700, 740, 90), at('How are you today', 40, 360, 170), at('Fine thank you', 450, 740, 250)];
    expect(bySide(cropped, 780)).toContain('Hello dear');
  });
});

describe('days in a chat', () => {
  it('dates the messages under a day line without making it a message', () => {
    const chat = parseChat('— Day 1 —\nThem: hello there\nMe: hi\nDay 3\nThem: send money', 'Daniel');
    expect(chat.map((m) => [m.text, m.day])).toEqual([['hello there', 'Day 1'], ['hi', 'Day 1'], ['send money', 'Day 3']]);
  });

  it('takes the date from a pasted export', () => {
    expect(parseChat('[12/03/2026, 10:12] Daniel: hi\n[14:05] Daniel: again')[0].day).toBe('12/03/2026');
  });

  it('shows the day in the timeline, or says the time is unknown', () => {
    const flag = (id: string, quote: string) => ({ id, quotes: [quote], phrases: [quote] }) as unknown as FlagHit;
    const flags = [flag('fast_love', 'I adore you'), flag('secrecy', 'keep it quiet')];
    const messages = [
      { from: 'them' as const, text: 'Good day to you.', time: '19:12', day: 'Day 1' },
      { from: 'them' as const, text: 'I adore you.', time: '08:12', day: 'Day 3' },
      { from: 'them' as const, text: 'Please keep it quiet.', time: '18:21' },
    ];
    expect(buildStory(messages, flags, { speakers: true }).timeline.map((t) => t.when)).toEqual(['Day 1', 'Day 3', 'time unknown']);
  });

  it('dates an AI reading from the device reading when the AI leaves the day out', async () => {
    const texts = ['Good morning, lovely to meet you.', 'I have never felt this close to anyone.', 'Can you send me £20 for phone credit?', 'Please keep this between us.'];
    const chatText = `— Day 1 —\nThem: ${texts[0]}\n— Day 3 —\nThem: ${texts[1]}\nThem: ${texts[2]}\n— Day 5 —\nThem: ${texts[3]}`;
    const r = await runCheck({ ...input(chatText), images: [{ mediaType: 'image/jpeg', data: 'AAAA' }] }, async () => ({
      transcript: texts.map((text, i) => ({ speaker: 'them', text, time: `0${i}:00` })),
      red_flags: [{ flagId: 'fast_love', quote: texts[1] }],
    }));
    expect(r.story.timeline.length).toBeGreaterThanOrEqual(3);
    expect(r.story.timeline.every((t) => /^Day [135]$/.test(t.when))).toBe(true);
  });
});

describe('the AI cannot add a promise the chat does not make', () => {
  const chat = 'Them: My uncle taught me crypto trading and I made £4,000 this week.\nThem: I can help you open an account on the trading app.';
  const check = (chatText: string) => runCheck({ ...input(chatText), askAI: true }, async () => ({
    transcript: [],
    summary: 'He talks about crypto trading and an app with you. He promises guaranteed profits on the app.',
    red_flags: [{ flagId: 'crypto', quote: 'My uncle taught me crypto trading', explanation: 'He is introducing crypto and claiming guaranteed profits.' }],
  }));

  it('drops “guaranteed” when the chat never says it', async () => {
    const r = await check(chat);
    expect(JSON.stringify([r.story.summary, r.flags.map((f) => f.why)])).not.toMatch(/guarantee/i);
    expect(cleanAi('He talks about crypto trading. He promises guaranteed profits.', 600, chat)).toBe('He talks about crypto trading.');
    expect(r.flags.find((f) => f.id === 'crypto')!.why).toBeTruthy();
  });

  it('keeps it when the chat does say it', async () => {
    const said = `${chat}\nThem: The profit is guaranteed.`;
    expect(cleanAi('He promises guaranteed profits.', 600, said)).toContain('guaranteed profits');
  });
});
