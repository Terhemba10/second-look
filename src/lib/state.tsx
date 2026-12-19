import { createContext, useContext, useState, type ReactNode } from 'react';
import type { CheckInput, CheckResult } from '../../shared/types';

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
  const setTheme = (t: string) => {
    document.documentElement.dataset.theme = t;
    setThemePref(t);
  };
  const reset = () => { setDraft(emptyDraft()); setResult(null); };
  return { draft, setDraft, result, setResult, reset, theme, setTheme, helper: helper === 'yes', setHelper: (h: boolean) => setHelper(h ? 'yes' : 'no') };
}

const Store = createContext<ReturnType<typeof useStore> | null>(null);
export const StoreProvider = ({ children }: { children: ReactNode }) => <Store.Provider value={useStore()}>{children}</Store.Provider>;
export const useApp = () => useContext(Store)!;
