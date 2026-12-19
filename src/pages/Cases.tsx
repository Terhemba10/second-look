import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FlagBag, applyContext, levelFor } from '../../shared/detect';
import { FLAG_BY_ID } from '../../shared/flags';
import { maskSecrets } from '../../shared/mask';
import { FUNDING_LABEL } from '../../shared/payments';
import type { Funding, Payment } from '../../shared/types';
import { SharePanel } from '../components/SharePanel';
import { Button, ButtonLink, Card, Empty, ErrorNote, Field, Loading, PageHeader, Pill, Timeline, useLoad } from '../components/ui';
import { api } from '../lib/api';
import type { CaseData, SavedCase } from '../lib/types';

export function Cases() {
  const { data, error } = useLoad(api.cases);
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;
  return (
    <div className="stack-lg">
      <PageHeader title="My cases">The checks you chose to save, with any payments you logged.</PageHeader>
      {!data.cases.length ? (
        <Empty>
          <p>Nothing saved. A case is only kept when you choose “Save this case” after a check.</p>
          <ButtonLink to="/check">Check someone</ButtonLink>
        </Empty>
      ) : (
        <ul className="grid plain">
          {data.cases.map((c) => (
            <li key={c.id}>
              <Link className="card pressable" to={`/cases/${c.id}`}>
                <Pill level={c.level} />
                <h2>{c.name}</h2>
                <span className="small muted">{c.payments.length} payment{c.payments.length === 1 ? '' : 's'} logged</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Payments can raise the level and add flags; they never remove what a check found. */
export function withPayments(c: CaseData, payments: Payment[]): CaseData {
  const bag = new FlagBag();
  const fromPayments = ['payment_history'];
  for (const f of c.flags.filter((x) => !fromPayments.includes(x.id))) {
    bag.add(f.id, 'chat');
    f.quotes.forEach((q) => bag.add(f.id, 'chat', q));
  }
  applyContext({ chatText: '', about: {}, facts: {}, asks: [], funding: [], payments }, bag);
  const flags = bag.list().filter((f) => FLAG_BY_ID.has(f.id));
  // An incomplete check stays incomplete unless the payments themselves are a clear stop.
  const found = levelFor(flags);
  const incomplete = c.level === 'partial' || c.level === 'unchecked';
  const level = incomplete && found !== 'stop' ? (flags.length ? 'partial' : c.level) : found;
  return { ...c, payments, flags: flags.map((f) => ({ id: f.id, quotes: f.quotes })), level };
}

const toData = ({ id: _id, updatedAt: _at, ...data }: SavedCase): CaseData => data;

function PaymentForm({ currency, onAdd }: { currency: Payment['currency']; onAdd: (p: Payment) => Promise<void> }) {
  const today = new Date().toISOString().slice(0, 10);
  const empty = { amount: '', currency, date: today, method: 'Bank transfer', purpose: '', funding: 'savings' as Funding };
  const [form, setForm] = useState(empty);
  const set = (patch: Partial<typeof empty>) => setForm((f) => ({ ...f, ...patch }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!(amount > 0)) return;
    await onAdd({ ...form, amount, purpose: maskSecrets(form.purpose).text, id: crypto.randomUUID() });
    setForm({ ...empty, currency: form.currency });
  }

  return (
    <form onSubmit={submit} className="stack">
      <h3>Log a payment</h3>
      <p className="small muted">Never type card or account numbers here.</p>
      <Field id="amount" label="Amount"><input id="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required value={form.amount} onChange={(e) => set({ amount: e.target.value })} /></Field>
      <Field id="currency" label="Currency">
        <select id="currency" value={form.currency} onChange={(e) => set({ currency: e.target.value as Payment['currency'] })}>
          <option value="£">Pounds (£)</option><option value="$">US dollars ($)</option><option value="C$">Canadian dollars (C$)</option><option value="€">Euros (€)</option>
        </select></Field>
      <Field id="date" label="Date"><input id="date" type="date" required max={today} value={form.date} onChange={(e) => set({ date: e.target.value })} /></Field>
      <Field id="method" label="How you paid">
        <select id="method" value={form.method} onChange={(e) => set({ method: e.target.value })}>
          {['Bank transfer', 'Card', 'Cash', 'Gift cards', 'Crypto transfer', 'Money transfer service', 'Other'].map((m) => <option key={m}>{m}</option>)}
        </select></Field>
      <Field id="purpose" label="What it was for"><input id="purpose" type="text" maxLength={120} value={form.purpose} onChange={(e) => set({ purpose: e.target.value })} /></Field>
      <Field id="funding" label="Where the money came from">
        <select id="funding" value={form.funding} onChange={(e) => set({ funding: e.target.value as Funding })}>
          {Object.entries(FUNDING_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select></Field>
      <Button type="submit">Add payment</Button>
    </form>
  );
}

export function CaseDetail() {
  const { id } = useParams();
  const { data, error, reload } = useLoad(api.cases);
  const [problem, setProblem] = useState('');
  const [sharing, setSharing] = useState(false);
  const navigate = useNavigate();
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Loading />;
  const found = data.cases.find((c) => c.id === id);
  if (!found) return <Empty><h1>I could not find that case</h1><Link to="/cases">Back to my cases</Link></Empty>;
  const current = toData(found);

  async function save(next: CaseData) {
    try { await api.updateCase(id!, next); await reload(); setProblem(''); } catch (e) { setProblem((e as Error).message); }
  }

  return (
    <div className="stack">
      <Link to="/cases">Back to my cases</Link>
      <PageHeader title={current.name}><Pill level={current.level} /></PageHeader>

      <Card title="Payments">
        <Timeline payments={current.payments} onRemove={(pid) => void save(withPayments(current, current.payments.filter((p) => p.id !== pid)))} />
        <PaymentForm currency={current.payments.at(-1)?.currency ?? '£'} onAdd={(p) => save(withPayments(current, [...current.payments, p]))} />
        <ErrorNote message={problem} />
      </Card>

      <Card title="Warning signs">
        {!current.flags.length && <p>No common warning signs, but I can’t verify who this person is.</p>}
        <ul className="stack plain">{current.flags.map((f) => <li key={f.id} className="stack-sm"><strong>{FLAG_BY_ID.get(f.id)?.title}</strong>{f.quotes.map((q) => <blockquote key={q}>“{q}”</blockquote>)}</li>)}</ul>
      </Card>

      <div className="row">
        <Button onClick={() => void import('../lib/pdf').then((m) => m.downloadReport(current))}>Download PDF report</Button>
        <Button variant="secondary" onClick={() => setSharing(true)}>Share with someone I trust</Button>
        <ButtonLink variant="secondary" to="/after-loss">I already sent money</ButtonLink>
      </div>
      {sharing && <SharePanel data={current} />}
      <Button variant="text" onClick={async () => {
        if (!confirm(`Delete the case for ${current.name}? This cannot be undone.`)) return;
        try { await api.deleteCase(id!); navigate('/cases'); } catch (e) { setProblem((e as Error).message); }
      }}>Delete this case</Button>
    </div>
  );
}
