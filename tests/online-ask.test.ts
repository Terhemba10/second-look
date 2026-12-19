import { describe, expect, it } from 'vitest';
import { runCheck } from '../server/check';
import type { CheckInput } from '../shared/types';

const check = (chatText: string, facts: CheckInput['facts'] = {}) => runCheck({ chatText, about: {}, facts, asks: [], funding: [] }, null);
const unmet = { metInPerson: 'no' } as const;
const met = { metInPerson: 'yes' } as const;
const level = async (chat: string, facts: CheckInput['facts']) => {
  const r = await check(chat, facts);
  return r.level === 'partial' ? r.soFar : r.level;
};

describe('met online and asked for something', () => {
  // None of these uses wording that a named-scam rule looks for.
  const asks = [
    'Sam: could you cover the vet for my dog, it is 80 pounds',
    'Sam: the kennel needs a deposit before they will take him',
    'Sam: can you give me the six numbers that just arrived by text',
    'Sam: please help me move the money for the landlord',
  ];

  it.each(asks)('is at least a caution, with their words quoted: %s', async (chat) => {
    const r = await check(chat, unmet);
    expect(['caution', 'stop']).toContain(r.level === 'partial' ? r.soFar : r.level);
    const hit = r.flags.find((f) => f.id === 'online_ask') ?? r.flags.find((f) => f.quotes.length);
    expect(chat).toContain(hit!.quotes[0]);
  });

  it.each([
    'Sam: the kennel needs a deposit today or he is turned away',
    'Sam: could you pay the vet fee with a gift card please',
    'Sam: register on the site and put the deposit in there for me',
    'Sam: please send the vet money and do not tell your family, they will not understand',
  ])('stops when there is pressure, a site or an odd way to pay: %s', async (chat) => {
    expect(await level(chat, unmet)).toBe('stop');
  });

  it('leaves the same request from someone already met as it was', async () => {
    const r = await check('Sam: could you cover the vet for my dog, it is 80 pounds', met);
    expect(r.flags.map((f) => f.id)).not.toContain('online_ask');
    expect(r.level).not.toBe('low');
  });
});

describe('ordinary chats', () => {
  it.each([
    "Sam: don't tell Mia, we are doing the surprise party at Joe's on Saturday night",
    "Sam: my brother's home from deployment next week, so we are having a barbecue at ours",
    'Sam: can you lend me your ladder this weekend, I want to clear the gutters',
    'Sam: I am deployed till June so the card from me will be late, love you all',
  ])('are low concern once the two have met: %s', async (chat) => {
    expect((await check(chat, met)).level).toBe('low');
  });

  it('paying on collection is not an ask', async () => {
    const r = await check('Tom: The table is here any time after ten\nMe: Do you need a deposit?\nTom: No need to send anything, pay cash or bank transfer when you collect', unmet);
    expect(r.flags.map((f) => f.id)).not.toContain('online_ask');
  });

  it('a short chat with someone not met is never called low', async () => {
    expect((await check('Sam: hey you, how is your evening going so far then', unmet)).level).toBe('partial');
  });
});
