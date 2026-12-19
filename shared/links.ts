// Official reporting routes. Verification status of each is recorded in docs/SOURCES.md.

export interface Contact { name: string; detail: string; url?: string; phone?: string }

export const REPORTING: { country: string; bankFirst: string; contacts: Contact[] }[] = [
  {
    country: 'United Kingdom',
    bankFirst: 'Call your bank using the number on the back of your card. You can also call 159 to be connected safely to many banks.',
    contacts: [
      { name: '159', detail: 'Connects you safely to your bank (run by Stop Scams UK).', phone: '159', url: 'https://stopscamsuk.org.uk/159' },
      { name: 'Report Fraud', detail: 'Report fraud in England, Wales and Northern Ireland.', phone: '0300 123 2040', url: 'https://www.reportfraud.police.uk' },
      { name: 'Police Scotland', detail: 'If you live in Scotland.', phone: '101' },
    ],
  },
  {
    country: 'United States',
    bankFirst: 'Call your bank or card company now using the number on your card or statement. Ask them to stop or recall the payment.',
    contacts: [
      { name: 'FTC', detail: 'Report a scam to the Federal Trade Commission.', url: 'https://reportfraud.ftc.gov' },
      { name: 'FBI IC3', detail: 'Internet Crime Complaint Center.', url: 'https://www.ic3.gov' },
    ],
  },
  {
    country: 'Canada',
    bankFirst: 'Call your bank now using the number on your card. Ask them to stop or recall the payment.',
    contacts: [
      { name: 'Canadian Anti-Fraud Centre', detail: 'Report by phone, weekdays.', phone: '1-888-495-8501', url: 'https://antifraudcentre-centreantifraude.ca/report-signalez-eng.htm' },
      { name: 'Report Cybercrime and Fraud', detail: 'Report online.', url: 'https://reportcyberandfraud.canada.ca/' },
    ],
  },
];

/** Which list a visitor sees first, from the hosting provider's country code. Anything else: no list. */
export const homeCountry = (code: string | null | undefined) =>
  REPORTING.find((r) => r.country === { GB: 'United Kingdom', US: 'United States', CA: 'Canada' }[code ?? ''])?.country ?? null;

export const CRISIS_DIRECTORY = 'https://findahelpline.com';

const DISTRESS = /\b(kill myself|end my life|suicid\w*|want to die|don'?t want to (live|be here)|no reason to live|can'?t go on|hopeless|nothing left to live)\b/i;
export const showsDistress = (text: string) => DISTRESS.test(text);

export const REAL_WORLD_TESTS = [
  'Ask for a live video call right now, not later.',
  'On that call, ask them to hold up today’s date on paper and make a gesture you choose.',
  'Ask a question that only the person they claim to be could answer, then check it yourself.',
  'Run their profile photo through a reverse image search.',
  'Ring any company, army or charity they mention, using a number you find yourself.',
];
export const FACE_SWAP_WARNING = 'Face-swap tools can fake a live video call, so passing these tests is not proof. If you have not met them in person, do not send money.';
