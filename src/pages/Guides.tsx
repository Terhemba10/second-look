import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CORE_RULE, FLAGS } from '../../shared/flags';
import { CRISIS_DIRECTORY, REPORTING, showsDistress } from '../../shared/links';
import { maskSecrets } from '../../shared/mask';
import { Button, ButtonLink, Card, CrisisNote, ErrorNote, Field, Note, PageHeader, Tag, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { useCountry } from '../lib/country';

export function Learn() {
  const section = (severity: 'stop' | 'caution', title: string) => (
    <section className="stack" aria-labelledby={severity}>
      <h2 id={severity}>{title}</h2>
      <ul className="grid plain">
        {FLAGS.filter((f) => f.severity === severity).map((f) => (
          <li key={f.id}>
            <details className="card">
              <summary><span className="stack-sm"><Tag tone={severity}>{severity === 'stop' ? 'Stop' : 'Be careful'}</Tag>{f.title}</span></summary>
              <p className="muted">{f.explain}</p>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <div className="stack-lg">
      <PageHeader title="Learn the warning signs">The patterns that show up again and again in scams. One is enough to stop and check.</PageHeader>
      <Note><p><strong>{CORE_RULE}</strong> A video call is not proof, because face-swap tools can fake one.</p></Note>
      {section('stop', 'Stop signs')}
      {section('caution', 'Be careful signs')}
    </div>
  );
}

function Countries({ list }: { list: typeof REPORTING }) {
  return (
    <>
      {list.map((c) => (
        <section key={c.country} className="card">
          <h3>{c.country}</h3>
          <p>{c.bankFirst}</p>
          <ul className="stack plain">
            {c.contacts.map((x) => (
              <li key={x.name}>
                {x.url ? <a href={x.url} target="_blank" rel="noreferrer">{x.name}</a> : <strong>{x.name}</strong>}
                {x.phone && <>, <a href={`tel:${x.phone.replace(/[^\d+]/g, '')}`}>{x.phone}</a></>}
                <div className="small muted">{x.detail}</div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function Reporting() {
  const country = useCountry();
  const others = REPORTING.filter((r) => r.country !== country);
  return (
    <>
      {country ? <Countries list={REPORTING.filter((r) => r.country === country)} />
        : <p>Call your bank using the number on your card, then tell your local police or national fraud reporting service.</p>}
      <details className="card">
        <summary>{country ? 'Other countries' : 'Contacts for the UK, US and Canada'}</summary>
        <div className="stack"><Countries list={others} /></div>
      </details>
    </>
  );
}

export function Help() {
  return (
    <div className="stack">
      <PageHeader title="Get help">Where to turn if you have sent money, want to report a scam, or need to talk to someone.</PageHeader>
      <ButtonLink to="/after-loss">I already sent money</ButtonLink>
      <h2>Report a scam</h2>
      <Reporting />
      <section className="card">
        <h2>If it all feels too much</h2>
        <p>Talking helps. <a href={CRISIS_DIRECTORY} target="_blank" rel="noreferrer">Find a free crisis line in your country</a>.</p>
      </section>
    </div>
  );
}

export function AfterLoss() {
  const [notes, setNotes] = useState('');
  const [caseId, setCaseId] = useState('');
  const [error, setError] = useState('');
  const { data } = useLoad(api.cases);
  const chosen = data?.cases.find((c) => c.id === caseId) ?? data?.cases[0];

  return (
    <div className="stack">
      <PageHeader title="You sent money. Here is what to do, in order.">This happens to careful people. Scams are organised crimes. Acting now can help.</PageHeader>
      <ol className="steps">
        <li><h2>Call your bank now</h2><p>Say: “I think I have been scammed. Please stop or recall the payment.” Use the number on your card.</p></li>
        <li><h2>Stop contact</h2><p>Do not send more money or explain yourself. Block them once you have saved the evidence. Change any password you shared.</p></li>
        <li><h2>Keep the evidence</h2><p>Screenshot chats and profiles. Keep receipts, account names, wallet addresses and dates. Do not delete anything.</p></li>
        <li><h2>Report it</h2><p>Use the links for your country below.</p></li>
      </ol>
      <Note warn><p><strong>Watch out for recovery scams.</strong> Someone may contact you and offer to get your money back for a fee. Do not pay them. Police and banks do not charge for this.</p></Note>
      <Reporting />

      <section className="card">
        <h2>Make a report for your bank and the police</h2>
        {data && !data.cases.length && <p>You have no saved case yet. <Link to="/check">Check the chat</Link>, save it and log your payments to include a timeline.</p>}
        {data && data.cases.length > 1 && (
          <>
            <label className="label" htmlFor="case">Which case?</label>
            <select id="case" value={chosen?.id} onChange={(e) => setCaseId(e.target.value)}>
              {data.cases.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </>
        )}
        <Field id="notes" label="What happened, in your own words (optional)" help="These words stay on your device and go only into the PDF.">
          <textarea id="notes" value={notes} maxLength={3000} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        {showsDistress(notes) && <CrisisNote />}
        <Button onClick={async () => {
          try {
            const { downloadReport } = await import('../lib/pdf');
            await downloadReport(chosen ?? { name: 'Not recorded', level: 'stop', flags: [], payments: [] }, maskSecrets(notes).text);
          } catch (e) { setError((e as Error).message); }
        }}>Download PDF report</Button>
        <ErrorNote message={error} />
      </section>
      <p>If you feel hopeless, <a href={CRISIS_DIRECTORY} target="_blank" rel="noreferrer">find a crisis line in your country</a>.</p>
    </div>
  );
}
