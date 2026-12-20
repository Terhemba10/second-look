import type { How, Payment, Verdict } from '../../shared/types';

export interface CaseData {
  name: string;
  platform?: string;
  level: Verdict;
  flags: { id: string; quotes: string[] }[];
  chatText?: string;
  payments: Payment[];
  /** How the check was done. */
  how?: Pick<How, 'read' | 'rules' | 'ai' | 'correction' | 'demo'>;
}
export interface SavedCase extends CaseData { id: string; updatedAt: string }
export interface Person { id: string; name: string; email: string | null }
