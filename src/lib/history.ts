// Past results, kept on this device only. No pictures and no conversation text are stored,
// apart from the short quotes that the warning signs point to.
import { useEffect, useState } from 'react';
import type { CheckResult } from '../../shared/types';

export interface PastCheck { id: string; at: string; name?: string; platform?: string; result: CheckResult }

const KEY = 'sl-history';
const CHANGED = 'sl-history-changed';

export function readHistory(): PastCheck[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((x) => x?.id && x?.result?.level) : [];
  } catch {
    return [];
  }
}

function write(list: PastCheck[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 30))); } catch { /* private browsing or full */ }
  window.dispatchEvent(new Event(CHANGED));
}

export function addHistory(result: CheckResult, name?: string, platform?: string) {
  const kept: CheckResult = { ...result, messages: [], transcript: undefined, ai: undefined };
  const entry = { id: crypto.randomUUID(), at: new Date().toISOString(), name, platform, result: kept };
  write([entry, ...readHistory()]);
  return entry.id;
}

export const removeHistory = (id: string) => write(readHistory().filter((x) => x.id !== id));
export const clearHistory = () => write([]);

export function useHistory() {
  const [list, setList] = useState(readHistory);
  useEffect(() => {
    const load = () => setList(readHistory());
    window.addEventListener(CHANGED, load);
    return () => window.removeEventListener(CHANGED, load);
  }, []);
  return list;
}
