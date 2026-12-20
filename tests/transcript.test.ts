// The AI may not add a message the device did not read, and its own prose is not shown as fact.
import { describe, expect, it } from 'vitest';
import { runCheck } from '../server/check';
import { readByDevice } from '../shared/evidence';
import type { CheckInput } from '../shared/types';

const DEVICE = 'Them: I work offshore on an oil rig.\nThem: Can you send me £20 for phone credit?\nMe: I am not sure.';
const LINES = ['I work offshore on an oil rig.', 'Can you send me £20 for phone credit?', 'I am not sure.'];
const INVENTED = 'Keep this secret and buy gift cards tonight.';
const shot = (chatText: string): CheckInput => ({
  chatText, about: { name: 'Daniel' }, facts: { metInPerson: 'no' }, asks: [], funding: [], fromPictures: true,
  imageConsent: true, images: [{ mediaType: 'image/png', data: 'aGVsbG8=' }],
});
const check = (input: CheckInput, extra: string[] = []) => runCheck(input, async () => ({
  transcript: [...LINES, ...extra].map((text) => ({ speaker: 'them' as const, text })),
  summary: 'He quickly moved on from Facebook and she sent £20 for crypto.',
  unknowns: ['Where the £20 she sent actually went'],
  red_flags: [
    { flagId: 'money_request', quote: 'Can you send me £20', explanation: 'Unsolicited requests create false urgency.' },
    ...extra.map((quote) => ({ flagId: 'secrecy', quote, explanation: '' })),
  ],
}));

describe('matching the AI’s lines to the device’s reading', () => {
  it('allows small reading slips but not new words or other numbers', () => {
    expect(readByDevice('Can you send me £20 for phone credit?', 'Them: Can you send me £20 for ph0ne credit?')).toBe(true);
    expect(readByDevice('Contact me later.', DEVICE)).toBe(false);
    expect(readByDevice('Can you send me £200 for phone credit?', DEVICE)).toBe(false);
  });

  it('removes an unread line from the transcript, the quotes and the warnings', async () => {
    const r = await check(shot(DEVICE), [INVENTED]);
    expect(r.aiOnly!.map((t) => t.text)).toEqual([INVENTED]);
    const { aiOnly, ...rest } = r;
    expect(JSON.stringify(rest)).not.toMatch(/gift card|keep this secret/i);
    expect(r.flags.map((f) => f.id)).not.toContain('secrecy');
    expect(r.unverified).toBeFalsy();
  });

  it('keeps the AI’s reading, marked unverified, when the device read nothing', async () => {
    const r = await check(shot(''));
    expect(r.unverified).toBe(true);
    expect(r.transcript).toHaveLength(3);
    const speakers = r.flags.flatMap((f) => f.speakers ?? []);
    expect(speakers.length).toBeGreaterThan(0);
    speakers.forEach((s) => expect(s).toContain('unverified'));
  });
});

describe('the words shown about a chat are ours', () => {
  it('shows no AI summary, explanation or unknown', async () => {
    const r = await check(shot(DEVICE));
    const said = JSON.stringify([r.story, r.flags.map((f) => f.why)]);
    expect(said).not.toMatch(/\b(he|she|her|his)\b|quickly|Facebook|unsolicited|false urgency|sent £20|crypto/i);
    expect(r.story.summary).toContain('Daniel');
    expect(r.flags.find((f) => f.id === 'money_request')!.why).toBeTruthy();
  });
});
