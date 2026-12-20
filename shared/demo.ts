// The scripted replies behind the "fixloop" example. Only the replies are scripted: the checker, the one
// correction step and the screen are the real ones. Nothing here is ever used for a real check.
const send = { flagId: 'money_request', quote: 'Can you send me £200 for a satellite card?', explanation: 'A request for money from someone you have not met.' };
const fast = { flagId: 'fast_love', quote: 'I have never felt this close to anyone.' };

export const DEMO_DRAFT = {
  summary: '',
  transcript: [],
  red_flags: [
    send,
    { flagId: 'secrecy', quote: 'Do not tell anyone about our money.', explanation: 'A request to keep things hidden.' }, // not in the chat
    { ...fast, explanation: 'Strong feelings come just before a request for £900.' }, // no £900 in the chat
  ],
};

export const DEMO_CORRECTION = {
  summary: '',
  transcript: [],
  red_flags: [
    send,
    { flagId: 'secrecy', quote: 'Please keep this between us.', explanation: 'A request to keep things hidden.' },
    { ...fast, explanation: 'Strong feelings come just before the £900 request.' }, // still wrong
  ],
};
