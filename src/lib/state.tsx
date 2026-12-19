import { createContext, useContext, useState, type ReactNode } from 'react';
import type { CheckInput, CheckResult } from '../../shared/types';

export interface ChatState {
  busy: { agree: boolean } | null;
  error: string;
  /** Typed questions and their written answers. */
  asked: { q: string; a: string[]; mayBeChat?: boolean }[];
  sample?: string;
  historyId?: string;
  saved?: CheckResult;
}
const emptyChat = (): ChatState => ({ busy: null, error: '', asked: [] });

export const emptyDraft = (): CheckInput => ({ chatText: '', images: [], about: {}, facts: {}, asks: [], funding: [] });

function usePref(key: string, initial: string) {
  const [value, setValue] = useState(() => {
    try { return localStorage.getItem(key) ?? initial; } catch { return initial; }
  });
  const set = (v: string) => {
    setValue(v);
    try { localStorage.setItem(key, v); } catch { /* private browsing */ }
  };
  return [value, set] as const;
}

function useStore() {
  // The draft and result live in memory only, so closing the tab removes them.
  const [draft, setDraft] = useState<CheckInput>(emptyDraft);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [theme, setThemePref] = usePref('sl-theme', 'light');
  const [helper, setHelper] = usePref('sl-helper', 'no');
  const [sizePref, setSizePref] = usePref('sl-size', '0');
  const [chat, setChat] = useState(emptyChat);
  const size = Math.min(2, Math.max(0, Number(sizePref) || 0));
  const setSize = (n: number) => {
    document.documentElement.dataset.size = String(n);
    setSizePref(String(n));
  };
  const setTheme = (t: string) => {
    document.documentElement.dataset.theme = t;
    setThemePref(t);
  };
  const reset = () => { setDraft(emptyDraft()); setResult(null); setChat(emptyChat()); };
  return { chat, setChat, size, setSize, draft, setDraft, result, setResult, reset, theme, setTheme, helper: helper === 'yes', setHelper: (h: boolean) => setHelper(h ? 'yes' : 'no') };
}

const Store = createContext<ReturnType<typeof useStore> | null>(null);
export const StoreProvider = ({ children }: { children: ReactNode }) => <Store.Provider value={useStore()}>{children}</Store.Provider>;
export const useApp = () => useContext(Store)!;
