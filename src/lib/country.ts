import { useEffect, useState } from 'react';
import { homeCountry } from '../../shared/links';
import { api } from './api';

let known: Promise<string | null> | null = null;

/** The visitor's reporting country, or null when it is another country or cannot be told. */
export function useCountry() {
  const [country, setCountry] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    known ??= api.status().then((s) => homeCountry(s.country), () => { known = null; return null; });
    void known.then((c) => on && setCountry(c));
    return () => { on = false; };
  }, []);
  return country;
}
