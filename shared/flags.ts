import type { Severity } from './types.js';

export interface FlagDef {
  id: string;
  severity: Severity;
  title: string;
  /** One plain sentence shown on the result and in the Learn guide. */
  explain: string;
  /** Checkbox wording for "What are they asking for?". */
  ask?: string;
}

// Order matters: the result screen lists flags in this order within each severity.
export const FLAGS: FlagDef[] = [
  { id: 'money_mule', severity: 'stop', ask: 'Receive money in my account and send it on, or use my account to take payments for them', title: 'They want to move money through your account', explain: 'This can make you part of money laundering without knowing it, and your bank may close your account.' },
  { id: 'share_details', severity: 'stop', ask: 'Share my ID documents, login, card details or verification codes', title: 'They want your ID, logins, card details or codes', explain: 'With these, someone can take money from you or borrow in your name.' },
  { id: 'create_account', severity: 'stop', ask: 'Create an account for them, or give them my account details or logins', title: 'They want an account opened or handed over', explain: 'An account in your name can be used for crime, and you would be the person who answers for it.' },
  { id: 'gift_cards', severity: 'stop', ask: 'Buy gift cards for them', title: 'They asked for gift cards', explain: 'No real official, bank or employer is paid in gift cards, and the money cannot be got back.' },
  { id: 'crypto', severity: 'stop', ask: 'Send cryptocurrency, invest together, or learn trading on a platform they recommend', title: 'Crypto or "trading together"', explain: 'Fake trading platforms show big profits on screen but do not let you take your money out.' },
  { id: 'online_ask', severity: 'caution', title: 'Someone you have not met is asking for money or a way to it', explain: 'You have not told me you have met in person, so the reason they give cannot be checked. Do not pay or share anything yet.' },
  { id: 'invest_pivot', severity: 'stop', title: 'A friendly chat has turned to investing', explain: 'Talk of their own success, then an offer to set you up or guide you, is how many investment scams begin.' },
  { id: 'card_frozen', severity: 'stop', ask: 'Their bank card is frozen: send money now and they will refund me later', title: 'Their card or bank is "frozen"', explain: 'A promise to pay you back once their bank reopens is a very common script, and the refund does not arrive.' },
  { id: 'cant_access_card', severity: 'stop', ask: 'They are overseas, at a base, offshore or struggling and cannot use their bank card', title: 'They say they cannot reach their own money', explain: 'People posted overseas can normally use their own bank, so this needs checking before any money moves.' },
  { id: 'release_fee', severity: 'stop', ask: 'Pay a fee, tax or customs charge to release money, an inheritance, a parcel or a prize', title: 'A fee to release money, a parcel or a prize', explain: 'After one fee is paid, another usually appears, and the promised money does not.' },
  { id: 'recovery', severity: 'stop', ask: 'Pay someone who says they can get my money back', title: 'Someone offers to get your money back for a fee', explain: 'This is often a second scam aimed at people who have already lost money.' },
  { id: 'overpayment', severity: 'stop', ask: 'Accept an overpayment and refund the difference', title: 'An overpayment you are asked to refund', explain: 'The first payment can bounce or be reversed after you have sent the difference.' },
  { id: 'borrow', severity: 'stop', ask: 'Borrow money, take a loan, take from a pension, or sell something to pay', title: 'Borrowing, pension or property money is involved', explain: 'This money is very hard to replace, and being pushed to use it is a serious warning sign.' },
  { id: 'travel', severity: 'stop', ask: 'Send money so they can travel to come and see me', title: 'Money so they can come and see you', explain: 'Travel, leave and visa costs are often followed by a last-minute problem that needs even more money.' },
  { id: 'tickets', severity: 'stop', ask: 'Pay for tickets (flights, events, travel), buy them for them, or buy tickets they are selling', title: 'They asked you to pay for tickets', explain: 'Tickets paid for someone you have not met are very often never used, or never existed.' },
  { id: 'medical', severity: 'stop', ask: 'Pay a medical or hospital bill (theirs or a relative’s)', title: 'A sudden medical or hospital bill', explain: 'An emergency you cannot check is one of the most common ways to make someone send money fast.' },
  { id: 'school_fees', severity: 'stop', ask: 'Pay school fees for their son or daughter', title: 'School fees for their child', explain: 'A story about a child is used because it is very hard to say no to.' },
  { id: 'emergency_threat', severity: 'stop', title: 'An emergency with a threat if you do not pay', explain: 'Being told someone will be arrested or stuck unless you pay is used to stop you checking.' },
  { id: 'romance_money', severity: 'stop', title: 'Money and romance, without having met', explain: 'If you have not met someone in person, do not send them money, however real the feelings are.' },

  { id: 'secrecy', severity: 'caution', ask: 'Keep this secret from family, friends or my bank', title: 'You are asked to keep it secret', explain: 'Secrecy keeps away the people who could help you check the story.' },
  { id: 'urgency', severity: 'caution', ask: 'Act fast ("today", "right now", "or I will lose it")', title: 'Pressure to act quickly', explain: 'Hurry stops you from thinking or asking anyone, and real problems can usually wait a day.' },
  { id: 'growing_payments', severity: 'caution', ask: 'Regular payments that keep growing', title: 'Payments that repeat or keep growing', explain: 'Small first payments are often used to make bigger ones feel normal.' },
  { id: 'cant_meet', severity: 'caution', ask: 'There is always a reason they cannot meet or do a live video call', title: 'Reasons not to meet or video call', explain: 'Someone who keeps avoiding it may not be who they say they are, and even a video call is not proof.' },
  { id: 'story_type', severity: 'caution', ask: 'Their story involves the military, an oil rig, work overseas, or being widowed with a fortune', title: 'A story that is often copied', explain: 'Real people do these jobs too, but scripts use them because they explain distance and money problems.' },
  { id: 'fast_love', severity: 'caution', ask: 'They declared love very quickly', title: 'Strong feelings very quickly', explain: 'Your feelings are real, but I can’t confirm the person is.' },
  { id: 'story_mismatch', severity: 'caution', ask: 'Their story does not match their profile or earlier messages', title: 'Details that do not add up', explain: 'Changing names, places, jobs or dates are worth asking about.' },
  { id: 'money_request', severity: 'caution', title: 'You are being asked for money', explain: 'Pause and check before you pay, especially if you have not met in person.' },
  { id: 'moved_app', severity: 'caution', title: 'The chat moved to another app early', explain: 'Moving away from the first app can get around its built-in protections and reporting tools.' },
  { id: 'payment_history', severity: 'caution', title: 'You have paid this person before', explain: 'Seeing all the payments together can show a pattern that one payment does not.' },
];

export const FLAG_BY_ID = new Map(FLAGS.map((f) => [f.id, f]));
export const ASK_FLAGS = FLAGS.filter((f) => f.ask);

export const LEVEL_TEXT = {
  low: {
    label: 'Low concern',
    headline: 'I found no common warning signs, but I can’t verify who this person is.',
    sub: 'Still, the core rule holds: if you have not met them in person, do not send money.',
  },
  caution: {
    label: 'Caution',
    headline: 'Some things here are worth checking before you pay.',
    sub: 'This does not mean anyone has done something wrong. Take a little time and check.',
  },
  stop: {
    label: 'Stop',
    headline: 'Please stop before you send anything.',
    sub: 'Your feelings are real, but I can’t confirm the person is. What I found matches patterns used in scams.',
  },
  partial: {
    label: 'Partial check',
    headline: 'I could only check part of this.',
    sub: 'This is not a full answer yet, and that is not your fault. Please hold off paying while you are unsure.',
  },
  unchecked: {
    label: 'Not checked yet',
    headline: 'I have not been able to check this yet.',
    sub: 'That is not your fault. With a little more of the chat, I can look properly.',
  },
} as const;

export const CORE_RULE = 'If you have not met them in person, do not send money.';
