// The fixes from the "next task" list: caps, the two newer patterns, answers kept apart, and grammar.
import { describe, expect, it } from 'vitest';
import { consistency, selfLinks } from '../shared/about';
import { nextSteps, questions, whyHere } from '../shared/advice';
import { FLAGS } from '../shared/flags';
import { SAMPLES } from '../shared/samples';
import { CLAIMS, EVENT } from '../shared/story';
import type { CheckInput, CheckResult } from '../shared/types';
import { runCheck } from '../server/check';
import { loadCases, pasted } from './campaign/cases';

const input = (more: Partial<CheckInput> = {}): CheckInput => ({ chatText: '', about: {}, facts: {}, asks: [], funding: [], ...more });
const ids = (r: CheckResult) => [...r.flags, ...r.general].map((f) => f.id);

describe('rules alone never call a money or pressure chat low', () => {
  for (const line of ['I paid the plumber yesterday', 'my account is new', 'the platform was late so I missed it', 'keep this secret from mum', 'I lost a gift card somewhere', 'the returns desk was shut']) {
    it(line, async () => {
      const r = await runCheck(input({ chatText: `Sam: ${line} and then we all went home for tea` }), null);
      expect(r.level).not.toBe('low');
    });
  }
  it('gives the reason', async () => {
    const r = await runCheck(input({ chatText: 'Sam: the train fare was so much money today, I walked home instead' }), null);
    expect(r).toMatchObject({ level: 'partial', soFar: 'low' });
    expect(r.partialWhy).toMatch(/money/);
  });
  it('caps a screenshot the device read badly', async () => {
    const chatText = 'Sam: see you at the park on Sunday, bring the dog and a flask of tea, and your warm coat too';
    expect((await runCheck(input({ chatText, fromPictures: true, lowRead: true }), null)).partialWhy).toMatch(/could not read/);
    expect((await runCheck(input({ chatText }), null)).level).toBe('low');
  });
});

describe('recovery fees and slow pivots', () => {
  for (const c of loadCases('tuning').filter((x) => ['recovery-fee', 'slow-pivot'].includes(x.category))) {
    it(`${c.id} is a Stop or Caution`, async () => {
      const r = await runCheck(input({ chatText: pasted(c), facts: { metInPerson: 'no' } }), null);
      expect(['stop', 'caution']).toContain(r.soFar ?? r.level);
    });
  }
});

describe('answers are never dressed up as evidence from the chat', () => {
  const chatText = 'Sam: the weather was lovely on our walk by the river this morning';
  it('says so when the rating comes only from the answers', async () => {
    const r = await runCheck(input({ chatText, asks: ['gift_cards'] }), null);
    expect(r).toMatchObject({ level: 'stop', fromAnswers: 'all', flags: [] });
  });
  it('counts what they typed under "what they asked for"', async () => {
    const r = await runCheck(input({ about: { askedFor: 'Apple gift cards' } }), null);
    expect(ids(r)).toContain('gift_cards');
    expect(r.flags).toEqual([]);
  });
});

describe('what you told me about them', () => {
  it('points out what does not fit, and gives only links the user opens', () => {
    const about = { name: 'Alex', job: 'doctor', location: 'Leeds', username: 'alex_77' };
    const notes = consistency({ about, facts: { metInPerson: 'no' } }, [{ from: 'them', text: "I'm on an oil rig now, I am working in Norway" }]);
    expect(notes.join(' ')).toMatch(/offshore/);
    expect(notes.join(' ')).toMatch(/Norway/);
    for (const l of selfLinks(about)) expect(l.url).toMatch(/^https:\/\//);
    expect(selfLinks(about).map((l) => l.title).join()).toMatch(/Alex.*scam/);
  });
});

describe('no broken sentences', () => {
  const stray = /(\s:|\b(they|you|he|she|it)\s*:|:\s*(is|are|was|can|has|works|asks|says)\b|\b(undefined|null|NaN)\b|\s{2,}|\.\.(?!\.))/;
  const verb = /^([a-z]+s|is|has|can)\b/;

  it('every summary clause starts with a verb', () => {
    for (const [, , clause] of CLAIMS) expect(clause).toMatch(verb);
    for (const clause of Object.values(EVENT)) expect(clause).toMatch(verb);
  });

  it('every sample and tuning chat reads cleanly', async () => {
    const inputs = [
      ...SAMPLES.map((s) => s.input),
      ...loadCases('tuning').map((c) => input({ chatText: pasted(c), about: { name: 'Daniel' } })),
      ...loadCases('tuning').map((c) => input({ chatText: pasted(c).replace(/^(\[[^\]]+\] )?Sam: /gm, '') })),
    ];
    for (const i of inputs) {
      const r = await runCheck(i, null);
      const ours = [r.story.summary.replace(/“[^”]*”/g, '“q”'), ...r.story.questions, ...r.story.timeline.map((t) => t.what), r.partialWhy ?? '',
        ...nextSteps(r.level, [...r.flags, ...r.general], '', r.story.amount), ...r.flags.map((f) => f.why!.replace(/“[^”]*”/g, '“q”'))];
      for (const text of ours) expect(text).not.toMatch(stray);
    }
  });

  it('the rule templates read cleanly for every flag', () => {
    for (const f of FLAGS) {
      const hit = { ...f, quotes: ['q'], phrases: ['q'], from: ['chat' as const] };
      for (const text of [whyHere(hit, 'they'), ...questions([hit], [f.id]), ...nextSteps('stop', [hit]), f.title, f.explain]) expect(text).not.toMatch(stray);
    }
  });
});
