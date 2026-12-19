export type Severity = 'stop' | 'caution';
export type Level = 'low' | 'caution' | 'stop';
export type Funding =
  | 'savings' | 'wages' | 'pension' | 'loan' | 'credit_card' | 'home' | 'family' | 'other';

export interface Message {
  from: 'them' | 'me' | 'unknown';
  name?: string;
  text: string;
}

export interface About {
  name?: string;
  username?: string;
  phone?: string;
  email?: string;
  website?: string;
  wallet?: string;
  business?: string;
  hasPhoto?: boolean;
}

export interface Facts {
  metInPerson?: 'yes' | 'no';
  talkingFor?: 'days' | 'weeks' | 'months' | 'year';
  movedApps?: 'yes' | 'no' | 'unsure';
}

export interface Payment {
  id: string;
  amount: number;
  currency: '£' | '$' | 'C$' | '€';
  date: string; // YYYY-MM-DD
  method: string;
  purpose: string;
  funding: Funding;
}

export interface Image {
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp';
  data: string; // base64, no data: prefix
}

export interface CheckInput {
  platform?: string;
  chatText: string;
  images?: Image[];
  about: About;
  facts: Facts;
  asks: string[];
  funding: Funding[];
  payments?: Payment[];
  /** The user ticked the box that allows their text to go to the AI service. */
  aiConsent?: boolean;
}

export interface FlagHit {
  id: string;
  severity: Severity;
  title: string;
  explain: string;
  quotes: string[];
  from: ('you' | 'chat' | 'ai' | 'payments')[];
}

export interface CheckResult {
  level: Level;
  flags: FlagHit[]; // most important first
  notes: string[];
  usedAI: boolean;
  fallbackReason?: string;
  /** How many AI checks remain today. */
  ai?: AiStatus;
  masked: string[];
  /** Chat lines, masked, so the screen can highlight them. Never stored unless the user saves. */
  messages: Message[];
}

export type ResearchLabel = 'warning' | 'nothing' | 'unchecked';
export interface ResearchItem {
  subject: string;
  label: ResearchLabel;
  detail: string;
  links: { title: string; url: string }[];
}

export interface AiStatus {
  /** 'off': no key or no database. 'region': Google's free service may not be offered there. */
  state: 'ready' | 'off' | 'region' | 'used_up' | 'busy_today';
  left: number;
  limit: number;
}
