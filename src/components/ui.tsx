import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { LEVEL_TEXT } from '../../shared/flags';
import { analysePayments, FUNDING_LABEL, money } from '../../shared/payments';
import { CRISIS_DIRECTORY } from '../../shared/links';
import type { Level, Payment } from '../../shared/types';
import { LogoIcon } from './Logo';

export const Pill = ({ level }: { level: Level }) => <span className={`pill ${level}`}>{LEVEL_TEXT[level].label}</span>;

export function Choice({ type, name, checked, onChange, children }: { type: 'radio' | 'checkbox'; name: string; checked: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <label className="choice">
      <input type={type} name={name} checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="card centre">
    <span aria-hidden="true" style={{ display: 'inline-block' }}><LogoIcon size={48} /></span>
    <div>{children}</div>
  </div>
);

export const Loading = ({ text = 'Loading…' }: { text?: string }) => (
  <div className="centre" role="status">
    <span aria-hidden="true" style={{ display: 'inline-block' }}><LogoIcon size={48} /></span>
    <p>{text}</p>
  </div>
);

export const ErrorNote = ({ message }: { message: string }) => (message ? <p className="note warn" role="alert">{message}</p> : null);

export function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(() => load().then((d) => { setData(d); setError(''); }).catch((e: Error) => setError(e.message)), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { void reload(); }, [reload]);
  return { data, error, reload };
}

export function Timeline({ payments, onRemove }: { payments: Payment[]; onRemove?: (id: string) => void }) {
  const p = analysePayments(payments);
  if (!p.sorted.length) return <p className="muted">No payments logged yet.</p>;
  return (
    <div>
      <p><strong>{p.message}</strong></p>
      {p.warnings.length > 0 && <p className="note warn">{p.warnings.join(' ')}</p>}
      <ol className="timeline">
        {p.sorted.map((x) => (
          <li key={x.id}>
            <strong>{money(x.currency, x.amount)}</strong> on {new Date(`${x.date}T12:00:00`).toLocaleDateString('en-GB', { dateStyle: 'medium' })}
            <div className="small muted">{[x.purpose, x.method, `From: ${FUNDING_LABEL[x.funding]}`].filter(Boolean).join(' · ')}</div>
            {onRemove && <button type="button" className="btn quiet small" onClick={() => onRemove(x.id)}>Remove<span className="sr-only"> payment of {money(x.currency, x.amount)} on {x.date}</span></button>}
          </li>
        ))}
      </ol>
    </div>
  );
}

export const CrisisNote = () => (
  <div className="note" role="note">
    <p><strong>It sounds like this is really heavy right now, and you matter more than any money.</strong></p>
    <p>Feeling shame is very common. Scams are run by organised criminals who practise on many people. This is not a sign that you are foolish.</p>
    <p>Please talk to someone today. <a href={CRISIS_DIRECTORY} target="_blank" rel="noreferrer">Find a free crisis line in your country</a>. If you are in immediate danger, call your emergency number.</p>
  </div>
);
