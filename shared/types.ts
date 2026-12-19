export type Severity = 'stop' | 'caution';
export type Level = 'low' | 'caution' | 'stop';
/** 'partial': the rules could not judge fully and the AI did not run. 'unchecked': too little to judge at all. */
export type Verdict = Level | 'partial' | 'unchecked';
export type Confidence = 'high' | 'medium' | 'low';
/** Why the AI did not run when the rules wanted it to. */
export type Blocked = 'not_agreed' | 'used_up' | 'region' | 'unavailable';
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
  /** Specific permission to send a picture that could not be read on the device. */
  imageConsent?: boolean;
  // These three stay in the browser; the server ignores them.
  /** Words read from screenshots on the device, shown for editing. */
  readText?: string;
  fromPictures?: boolean;
  ocrFailed?: boolean;
}

export interface FlagHit {
  id: string;
  severity: Severity;
  title: string;
  explain: string;
  quotes: string[];
  /** The exact words that set the rule off. */
  phrases: string[];
  from: ('you' | 'chat' | 'ai' | 'payments')[];
}

export interface CheckResult {
  level: Verdict;
  /** For a partial check: the best the rules could say. */
  soFar?: Level;
  confidence: Confidence;
  reason?: Blocked;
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
