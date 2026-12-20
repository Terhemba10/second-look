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
  /** The day line above it in the chat (“Day 3”, “Monday”, a date), when there is one. */
  day?: string;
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
  location?: string;
  job?: string;
  howMet?: string;
  askedFor?: string;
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
  /** What the device read in this picture. Stays in the browser. */
  read?: string;
  low?: boolean;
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
  /** Permission for the AI to read the screenshots themselves. */
  imageConsent?: boolean;
  /** Ask the AI even if the rules are sure (after the user corrects what was read). */
  askAI?: boolean;
  // Used by the browser; the server only uses the last two to say how the chat was read.
  /** Words read from screenshots on the device, shown for editing. */
  readText?: string;
  fromPictures?: boolean;
  ocrFailed?: boolean;
  /** The device read a picture, but not clearly. */
  lowRead?: boolean;
}

export interface FlagHit {
  id: string;
  severity: Severity;
  title: string;
  explain: string;
  quotes: string[];
  /** The exact words that set the rule off. */
  phrases: string[];
  /** Who said each quote, when known. */
  speakers?: string[];
  /** Why it matters in this chat. */
  why?: string;
  from: ('you' | 'chat' | 'ai' | 'payments')[];
}

export interface TimelineStep { when: string; what: string; quote: string }
export interface TranscriptLine { speaker: 'me' | 'them' | 'unknown'; text: string; time: string }
/** Something the checker found in the AI's first reply. */
export interface Caught { claim: string; why: string; outcome: 'fixed' | 'set_aside' }
export interface How {
  read: 'gemini' | 'device' | 'typed' | 'failed' | 'none';
  rules: number;
  ai: 'ran' | 'not_needed' | 'too_little' | 'not_ticked' | 'region' | 'used_up' | 'busy' | 'unavailable';
  left?: number;
  limit?: number;
  /** Whether the one correction step ran: set whenever the AI ran. */
  correction?: 'ran' | 'not_needed' | 'skipped' | 'failed';
  /** The scripted example: no model was called. */
  demo?: boolean;
}
export interface Story {
  summary: string;
  timeline: TimelineStep[];
  claims: string[];
  amount: string;
  questions: string[];
  reassuring: { point: string; quote: string }[];
  unknowns: string[];
}

export interface CheckResult {
  level: Verdict;
  /** For a partial check: the best the rules could say. */
  soFar?: Level;
  /** Why this is not called low concern. */
  partialWhy?: string;
  /** A Caution or Stop that rests on the user's answers: all of it, or its strongest part. */
  fromAnswers?: 'all' | 'strongest';
  confidence: Confidence;
  reason?: Blocked;
  flags: FlagHit[]; // most important first; every one has a quote from the chat
  /** Signs that come from the user's answers or payments, with no words from the chat to point to. */
  general: FlagHit[];
  story: Story;
  how: How;
  /** What the AI read in the screenshots. */
  transcript?: TranscriptLine[];
  /** Lines the AI read that the device did not. They take no part in the check. */
  aiOnly?: TranscriptLine[];
  /** The device read nothing, so the transcript and quotes rest on the AI alone. */
  unverified?: boolean;
  notes: string[];
  /** What the checker caught in the AI's first reply, and what became of it. Absent when nothing was. */
  checked?: Caught[];
  usedAI: boolean;
  fallbackReason?: string;
  /** How many AI checks remain today. */
  ai?: AiStatus;
  masked: string[];
  /** Chat lines, masked, so the screen can highlight them. Never stored unless the user saves. */
  messages: Message[];
}

export interface AiStatus {
  /** 'off': no key or no database. 'region': Google's free service may not be offered there. */
  state: 'ready' | 'off' | 'region' | 'used_up' | 'busy_today';
  left: number;
  limit: number;
}
