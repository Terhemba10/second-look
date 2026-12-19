import { CircleAlert, CircleDashed, CircleHelp, Info, OctagonAlert, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useCallback, useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { LEVEL_TEXT } from '../../shared/flags';
import { analysePayments, FUNDING_LABEL, money } from '../../shared/payments';
import { CRISIS_DIRECTORY } from '../../shared/links';
import type { Level, Payment, Verdict } from '../../shared/types';
import { LogoIcon } from './Logo';

type Variant = 'primary' | 'secondary' | 'text';
const btn = (variant: Variant) => (variant === 'primary' ? 'btn' : `btn ${variant}`);

export const Button = ({ variant = 'primary', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) => (
  <button type="button" {...props} className={btn(variant)} />
);
export const ButtonLink = ({ variant = 'primary', ...props }: LinkProps & { variant?: Variant }) => (
  <Link {...props} className={btn(variant)} />
);

export const Card = ({ title, id, children }: { title?: ReactNode; id?: string; children: ReactNode }) => (
  <section className="card" id={id} aria-labelledby={title && id ? `${id}-h` : undefined}>
    {title && <h2 id={id ? `${id}-h` : undefined}>{title}</h2>}
    {children}
  </section>
);

export const PageHeader = ({ title, children }: { title: ReactNode; children?: ReactNode }) => (
  <header className="page-header">
    <h1>{title}</h1>
    {children && <p>{children}</p>}
  </header>
);

/** A label, its control, and the helper or problem text under it. */
export const Field = ({ id, label, help, problem, children }: { id: string; label: string; help?: ReactNode; problem?: string; children: ReactNode }) => (
  <div className="field">
    <label htmlFor={id}>{label}</label>
    {children}
    {help && <p className="help">{help}</p>}
    {problem && <p className="problem" role="status">{problem}</p>}
  </div>
);

export const StepIndicator = ({ step, total }: { step: number; total: number }) => (
  <div className="stepper">
    <p className="small muted">Step {step} of {total}</p>
    <progress max={total} value={step} aria-label={`Step ${step} of ${total}`} />
  </div>
);

export const Tag = ({ tone, children }: { tone?: Verdict | 'warning' | 'nothing' | 'unchecked'; children: ReactNode }) => (
  <span className={tone ? `tag ${tone}` : 'tag'}>{children}</span>
);
export const Pill = ({ level }: { level: Verdict }) => <Tag tone={level}>{LEVEL_TEXT[level].label}</Tag>;

const LEVEL_ICON: Record<Verdict, LucideIcon> = { stop: OctagonAlert, caution: TriangleAlert, low: Info, partial: CircleDashed, unchecked: CircleHelp };

export function StatusBanner({ level, heading: Heading = 'h1', sub }: { level: Verdict; heading?: 'h1' | 'h2'; sub?: string }) {
  const Icon = LEVEL_ICON[level];
  const text = LEVEL_TEXT[level];
  return (
    <div className={`banner ${level}`}>
      <Icon size={32} aria-hidden="true" />
      <div className="stack-sm">
        <p className="level">{text.label}</p>
        <Heading>{text.headline}</Heading>
        <p>{sub ?? text.sub}</p>
      </div>
    </div>
  );
}

export const Note = ({ warn, role, children }: { warn?: boolean; role?: string; children: ReactNode }) => {
  const Icon = warn ? CircleAlert : Info;
  return (
    <div className={warn ? 'note warn' : 'note'} role={role}>
      <Icon size={20} aria-hidden="true" />
      <div className="stack-sm">{children}</div>
    </div>
  );
};

export function Choice({ type, name, checked, onChange, children }: { type: 'radio' | 'checkbox'; name: string; checked: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return (
    <label className="choice">
      <input type={type} name={name} checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="card centre empty">
    <LogoIcon size={56} />
    {children}
  </div>
);

export const Loading = ({ text = 'Loading…' }: { text?: string }) => (
  <div className="centre empty" role="status">
    <LogoIcon size={56} />
    <p>{text}</p>
    <div className="skeleton" aria-hidden="true"><span /><span /><span /></div>
  </div>
);

export const ErrorNote = ({ message }: { message: string }) => (message ? <Note warn role="alert"><p>{message}</p></Note> : null);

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
    <div className="stack">
      <p><strong>{p.message}</strong></p>
      {p.warnings.length > 0 && <Note warn><p>{p.warnings.join(' ')}</p></Note>}
      <ol className="timeline stack">
        {p.sorted.map((x) => (
          <li key={x.id}>
            <strong>{money(x.currency, x.amount)}</strong> on {new Date(`${x.date}T12:00:00`).toLocaleDateString('en-GB', { dateStyle: 'medium' })}
            <div className="small muted">{[x.purpose, x.method, `From: ${FUNDING_LABEL[x.funding]}`].filter(Boolean).join(', ')}</div>
            {onRemove && <Button variant="text" onClick={() => onRemove(x.id)}>Remove<span className="sr-only"> payment of {money(x.currency, x.amount)} on {x.date}</span></Button>}
          </li>
        ))}
      </ol>
    </div>
  );
}

export const CrisisNote = () => (
  <Note role="note">
    <p><strong>It sounds like this is really heavy right now, and you matter more than any money.</strong></p>
    <p>Feeling shame is very common. Scams are run by organised criminals who practise on many people. This is not a sign that you are foolish.</p>
    <p>Please talk to someone today. <a href={CRISIS_DIRECTORY} target="_blank" rel="noreferrer">Find a free crisis line in your country</a>. If you are in immediate danger, call your emergency number.</p>
  </Note>
);
