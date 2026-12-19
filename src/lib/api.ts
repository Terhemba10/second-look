import type { CaseData, SavedCase, Person } from './types';
import type { About, CheckInput, CheckResult, ResearchItem, Verdict, AiStatus } from '../../shared/types';

async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      // The time zone is only used to decide whether the AI may be offered if the country is unknown.
      headers: { 'X-Timezone': Intl.DateTimeFormat().resolvedOptions().timeZone ?? '', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('I could not reach the server. Please check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? 'Something went wrong. Please try again.');
  return data as T;
}

export interface ShareBody { personName?: string; level: Verdict; flags: { id: string; quotes: string[] }[] }

export const api = {
  status: () => request<{ country?: string | null; ai: AiStatus; email: boolean; saving: boolean }>('/status'),
  check: (input: CheckInput) => request<CheckResult>('/check', 'POST', input),
  research: (about: About) => request<{ items: ResearchItem[] }>('/research', 'POST', { about }),
  me: () => request<{ email: string | null }>('/me'),
  requestCode: (email: string) => request<{ sent: boolean }>('/auth/request', 'POST', { email }),
  verify: (email: string, code: string) => request<{ email: string }>('/auth/verify', 'POST', { email, code }),
  signOut: () => request('/auth/signout', 'POST', {}),
  cases: () => request<{ cases: SavedCase[] }>('/cases'),
  saveCase: (data: CaseData) => request<{ id: string }>('/cases', 'POST', data),
  updateCase: (id: string, data: CaseData) => request(`/cases/${id}`, 'PUT', data),
  deleteCase: (id: string) => request(`/cases/${id}`, 'DELETE'),
  trusted: () => request<{ people: Person[] }>('/trusted'),
  addTrusted: (name: string, email: string) => request('/trusted', 'POST', { name, email }),
  removeTrusted: (id: string) => request(`/trusted/${id}`, 'DELETE'),
  share: (body: ShareBody) => request<{ token: string; id: string; days: number }>('/shares', 'POST', body),
  shared: (token: string) => request<ShareBody & { createdAt: string }>(`/shares/${token}`),
  unshare: (id: string) => request(`/shares/${id}`, 'DELETE'),
  shareEmail: (trustedId: string, token: string) => request('/share-email', 'POST', { trustedId, token }),
  reminder: () => request('/reminder', 'POST', {}),
  deleteAll: () => request('/me', 'DELETE'),
};
