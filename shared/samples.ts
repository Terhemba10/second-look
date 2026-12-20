// Fictional composite scenarios. No real people, photos or messages.
import type { CheckInput, Payment } from './types.js';

export interface Sample {
  id: string;
  kind: 'scam' | 'control';
  title: string;
  blurb: string;
  input: CheckInput;
}

const pay = (id: string, date: string, amount: number, currency: Payment['currency'], method: string, purpose: string, funding: Payment['funding']): Payment =>
  ({ id, date, amount, currency, method, purpose, funding });

const daniel = `[03/03, 19:02] Daniel: Hello Margaret, I hope this is not too forward. Your garden photos made me smile.
[03/03, 19:20] Me: That's kind. Do I know you?
[03/03, 19:24] Daniel: Not yet. I am a soldier, deployed overseas with a peacekeeping unit. Evenings are long here.
[03/03, 19:31] Me: That must be hard.
[03/03, 19:33] Daniel: It is. I lost my wife four years ago. I am a widower with one son.
[04/03, 08:10] Daniel: Good morning. Can we talk on WhatsApp? Facebook is not secure for us on duty.
[04/03, 08:45] Me: All right, here is my number.
[05/03, 21:02] Daniel: I keep reading your messages. I have never felt understood like this.
[05/03, 21:05] Me: We've only just met!
[05/03, 21:08] Daniel: When God sends you someone, you know. You are my soulmate, Margaret.
[06/03, 07:55] Me: Could we do a video call this weekend?
[06/03, 08:01] Daniel: I wish. We are not allowed to video call from the base, for security.
[08/03, 22:14] Daniel: My love, I am embarrassed to ask. My phone credit is finishing and I will not be able to write.
[08/03, 22:15] Daniel: Could you send me £150 for credit? I will pay you back.
[08/03, 22:40] Me: I suppose I can. How do I send it?
[09/03, 09:12] Daniel: Thank you. You are an angel. Please don't tell your children yet, they won't understand what we have.
[15/03, 18:30] Daniel: Something terrible has happened. My bank card is frozen because of a login from here.
[15/03, 18:31] Daniel: I need you to send £2,400 right now and I'll refund you when the bank reopens on Monday.
[15/03, 18:50] Me: That's a lot of money for me.
[15/03, 18:52] Daniel: I cannot access my account until they reopen. If it is not paid today or before morning I will be in serious trouble.
[15/03, 19:10] Daniel: If the bank asks, tell the bank it is for home repairs. They are nosy.
[22/03, 20:00] Daniel: Good news. My leave request is approved. I want to come and see you.
[22/03, 20:02] Me: Really? When?
[22/03, 20:05] Daniel: As soon as the travel fee is paid. It is £1,800 and then I fly to see you and hold you.
[23/03, 10:15] Me: I'm not sure I have it.
[23/03, 10:20] Daniel: Do you not want to be with me? I love you more than anything.
[30/03, 21:00] Daniel: I have been thinking about our future. My friend showed me a trading platform for bitcoin.
[30/03, 21:03] Daniel: We can invest together and buy our cottage. I will teach you how to trade.
[30/03, 21:30] Me: I don't understand crypto.
[30/03, 21:32] Daniel: You don't need to. Start small. You could use a little of your pension to begin.
[31/03, 09:00] Daniel: Please hurry, the window closes tonight.
[31/03, 09:30] Me: I want to think about it.
[31/03, 09:31] Daniel: After everything? I thought you trusted me.`;

const elena = `Elena: Hi Robert! I love your woodworking page. Did you really make that rocking chair?
Me: I did, took me all winter.
Elena: You have patient hands. My late father was a carpenter. I'm a nurse working overseas right now.
Me: Where are you stationed?
Elena: At a field clinic abroad. Long shifts, but your messages help.
Me: I'm glad. It's been quiet here since my wife passed.
Elena: I'm so sorry. I lost my husband too. I think we were meant to be friends at least.
Me: I think so.
Elena: Good morning sunshine! Did you eat breakfast?
Me: Toast and coffee.
Elena: I look forward to you every day now. Is it strange that I'm falling for you?
Me: A little fast, but nice.
Elena: My camera is broken after the humidity here, or I would show you the sunset.
Me: No problem.
Elena: My uncle works in finance. He showed me a trading platform that has changed my life.
Me: I'm not much of an investor.
Elena: I will teach you to trade. We start with $500 and you watch it grow.
Me: All right, just the $500.
Elena: Look at your balance! $640 already. I'm so proud of us.
Me: That's something.
Elena: Each week add a little more. $1,000 this week is perfect.
Me: Done.
Elena: Robert, the gold window is open. To reach the next level you need to deposit more.
Me: I don't have that lying around.
Elena: You could withdraw from your 401k. You will put it back in a month with profit.
Me: That is my retirement.
Elena: It is our retirement, my love. Don't tell your daughter, she won't understand and she will worry.
Me: She does worry.
Elena: Please do it today before the market closes.
Me: I moved $15,000.
Elena: You make me so happy. I want to visit you for your birthday.
Me: I would love that.
Elena: Can you buy the flight tickets? My pay is locked until my contract ends. I will pay you back.
Me: How much are they?
Elena: Only $2,200. Please book the tickets this week so we do not lose the fare.`;

const amara = `Dr. Amara: Good evening David. Your profile says you like hiking. So do I, when I have the chance.
Me: Hi Amara. What do you do?
Dr. Amara: I am a surgeon, currently on a UN mission abroad.
Me: That's impressive.
Dr. Amara: It is tiring. Can we move to WhatsApp? I rarely open this dating app.
Me: Sure.
Dr. Amara: I am a single mother. My daughter Grace is at boarding school.
Me: How old is she?
Dr. Amara: Twelve. She is my whole world. And lately you are part of it too.
Me: That's sweet.
Dr. Amara: I am falling in love with you, David. I did not plan this.
Me: I like you a lot too. Shall we video call?
Dr. Amara: The mission does not permit video calls. Only messages.
Me: Okay.
Dr. Amara: David, I hate to ask. Grace's school fees are due and I cannot access my bank from the mission.
Me: How much?
Dr. Amara: Could you send C$1,900? I will refund you on my first day of leave.
Me: I can do that.
Dr. Amara: God sent you to us. Grace says thank you.
Me: You're welcome.
Dr. Amara: One more thing. A colleague owes me money. Can you receive the funds into your account and then forward it to my agent?
Me: Why not send it to your agent directly?
Dr. Amara: His bank is abroad. You keep a little for your trouble. It is urgent.
Me: I'm not sure about that.
Dr. Amara: If you loved me you would not question me. Please don't mention it to your bank.
Me: I need to think.
Dr. Amara: Think quickly, it must be today or before Friday.
Mr. Cole: Good afternoon sir. I am with a fund recovery agency. We understand you have lost money recently.
Me: How did you know that?
Mr. Cole: We monitor fraud databases. We can recover your lost money for a small fee of C$600.
Me: Is this official?
Mr. Cole: Completely official. Pay the processing fee today and your funds will be released within 48 hours.`;

const friend = `Priya: That was such a lovely dinner on Saturday, it was great to see you.
Me: It really was! We should not leave it a year next time.
Priya: Agreed. I put the whole bill on my card, it came to £64.
Me: Oh thank you, I meant to sort that out.
Priya: No rush at all. Your half is £32 whenever you get a minute.
Me: I'll send it tonight.
Priya: Lovely. How is your mum doing after her hip?
Me: Much better, walking to the shop now.
Priya: So pleased. Give her my love.
Me: I will. Are you still coming up in June?
Priya: Yes, train is booked. I'll bring the photos from the old days.`;

const seller = `Tom: Hi, yes the oak dining table is still available.
Me: Great. Is there any damage?
Tom: A few scratches on one leg, I can send a close-up.
Me: Please do. Would you take £80?
Tom: £90 and it's yours. It cost a lot more new.
Me: Fine. Can I come and see it on Saturday?
Tom: Of course, any time after 10. We're near the library.
Me: Do you need a deposit?
Tom: No need to send anything. Have a look first and pay cash or bank transfer when you collect.
Me: Perfect, thank you.
Tom: You'll need a car with the seats down, the top does not come off.`;

const nadia = `Nadia: Hello Peter, your photos of the coast are lovely.
Me: Thank you, I walk there most days.
Nadia: I work on a cargo ship, so I only get a signal at night.
Me: That sounds lonely.
Nadia: I think about you all day. I have never felt this close to anyone.
Nadia: My wages are stuck until we dock. Can you send me £200 for a satellite card?
Me: I am not sure.
Nadia: Please keep this between us. Your friends would only worry.`;

export const SAMPLES: Sample[] = [
  {
    id: 'daniel', kind: 'scam', title: 'Margaret and “Daniel”',
    blurb: 'UK. A soldier posted overseas, met on Facebook. The requests grow quickly.',
    input: {
      platform: 'Facebook', chatText: daniel,
      about: { name: 'Daniel', email: 'daniel.hart.army@gmail.com', business: 'British Army' },
      facts: { metInPerson: 'no', talkingFor: 'weeks', movedApps: 'yes' },
      asks: ['card_frozen', 'travel', 'crypto', 'secrecy', 'urgency'],
      funding: ['savings', 'pension'],
      payments: [
        pay('d1', '2026-03-09', 150, '£', 'Bank transfer', 'Phone credit', 'wages'),
        pay('d2', '2026-03-15', 2400, '£', 'Bank transfer', 'Frozen card', 'savings'),
      ],
    },
  },
  {
    id: 'elena', kind: 'scam', title: 'Robert and “Elena”',
    blurb: 'US. A nurse overseas, met on Instagram, who introduces a trading platform.',
    input: {
      platform: 'Instagram', chatText: elena,
      about: { name: 'Elena', username: '@elena.cares.abroad' },
      facts: { metInPerson: 'no', talkingFor: 'months', movedApps: 'no' },
      asks: ['crypto', 'borrow', 'tickets', 'growing_payments'],
      funding: ['savings', 'pension'],
      payments: [
        pay('e1', '2026-04-03', 500, '$', 'Crypto transfer', 'Trading platform', 'savings'),
        pay('e2', '2026-04-10', 1000, '$', 'Crypto transfer', 'Trading platform', 'savings'),
        pay('e3', '2026-04-17', 2500, '$', 'Crypto transfer', 'Trading platform', 'savings'),
        pay('e4', '2026-04-24', 15000, '$', 'Crypto transfer', 'Next trading level', 'pension'),
      ],
    },
  },
  {
    id: 'amara', kind: 'scam', title: 'David and “Dr. Amara”',
    blurb: 'Canada. A surgeon on a mission, met on a dating app. Then a “recovery agent” appears.',
    input: {
      platform: 'Dating app', chatText: amara,
      about: { name: 'Amara' },
      facts: { metInPerson: 'no', talkingFor: 'weeks', movedApps: 'yes' },
      asks: ['school_fees', 'money_mule', 'recovery', 'cant_access_card'],
      funding: ['savings'],
      payments: [pay('a1', '2026-05-12', 1900, 'C$', 'Bank transfer', 'School fees', 'savings')],
    },
  },
  {
    id: 'friend', kind: 'control', title: 'Splitting a dinner bill',
    blurb: 'An old friend asks for your half of a meal you shared.',
    input: {
      platform: 'WhatsApp', chatText: friend, about: { name: 'Priya' },
      facts: { metInPerson: 'yes', talkingFor: 'year', movedApps: 'no' }, asks: [], funding: ['wages'],
    },
  },
  {
    id: 'seller', kind: 'control', title: 'Buying a second-hand table',
    blurb: 'A local seller who says to look first and pay on collection.',
    input: {
      platform: 'Facebook', chatText: seller, about: { name: 'Tom' },
      facts: { metInPerson: 'no', talkingFor: 'days', movedApps: 'no' }, asks: [], funding: ['wages'],
    },
  },
];

/** The scripted example of the checker. Kept apart: it shows how the AI step is checked, not a kind of chat. */
export const DEMO: Sample = {
  id: 'fixloop', kind: 'scam', title: 'Demo: the checker at work',
  blurb: 'Peter and “Nadia”. A scripted first draft with two mistakes, so you can see them caught.',
  input: {
    platform: 'Facebook', chatText: nadia, about: { name: 'Nadia' },
    facts: { metInPerson: 'no', talkingFor: 'weeks', movedApps: 'no' }, asks: [], funding: [],
  },
};
