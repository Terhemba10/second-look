import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CORE_RULE, FLAGS } from '../../shared/flags';
import { CRISIS_DIRECTORY, REPORTING, showsDistress } from '../../shared/links';
import { maskSecrets } from '../../shared/mask';
import { CrisisNote, ErrorNote, useLoad } from '../components/ui';
import { api } from '../lib/api';

export function Learn() {
  const section = (severity: 'stop' | 'caution', title: string) => (
    <section>
      <h2>{title}</h2>
      <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>
        {FLAGS.filter((f) => f.severity === severity).map((f) => (
          <li key={f.id} className="card"><h3>{f.title}</h3><p style={{ margin: 0 }}>{f.explain}</p></li>
        ))}
      </ul>
    </section>
  );
  return (
    <div className="stack">
      <h1>Learn the warning signs</h1>
      <p className="note"><strong>{CORE_RULE}</strong> A video call is not proof, because face-swap tools can fake one.</p>
      {section('stop', 'Stop signs')}
      {section('caution', 'Be careful signs')}
    </div>
  );
}

function Reporting() {
  return (
    <>
      {REPORTING.map((c) => (
        <section key={c.country} className="card">
          <h3>{c.country}</h3>
          <p>{c.bankFirst}</p>
          <ul>
            {c.contacts.map((x) => (
              <li key={x.name}>
                {x.url ? <a href={x.url} target="_blank" rel="noreferrer">{x.name}</a> : <strong>{x.name}</strong>}
                {x.phone && <> · <a href={`tel:${x.phone.replace(/[^\d+]/g, '')}`}>{x.phone}</a></>}
                <div className="small muted">{x.detail}</div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export function Help() {
  return (
    <div className="stack">
      <h1>Get help</h1>
      <Link className="btn" to="/after-loss">I already sent money</Link>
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
      <h1>You sent money. Here is what to do, in order.</h1>
      <p>This happens to careful people. Scams are organised crimes. Acting now can help.</p>
      <ol className="stack">
        <li className="card"><h2>Call your bank now</h2><p>Say: “I think I have been scammed. Please stop or recall the payment.” Use the number on your card.</p></li>
        <li className="card"><h2>Stop contact</h2><p>Do not send more money or explain yourself. Block them once you have saved the evidence. Change any password you shared.</p></li>
        <li className="card"><h2>Keep the evidence</h2><p>Screenshot chats and profiles. Keep receipts, account names, wallet addresses and dates. Do not delete anything.</p></li>
        <li className="card"><h2>Report it</h2><p>Use the links for your country below.</p></li>
      </ol>
      <p className="note warn"><strong>Watch out for recovery scams.</strong> Someone may contact you and offer to get your money back for a fee. Do not pay them. Police and banks do not charge for this.</p>
      <Reporting />

      <section className="card">
        <h2>Make a report for your bank and the police</h2>
        {data && !data.cases.length && <p>You have no saved case yet. <Link to="/check">Check the chat</Link>, save it and log your payments to include a timeline.</p>}
        {data && data.cases.length > 1 && (
          <>
            <label className="field" htmlFor="case">Which case?</label>
            <select id="case" value={chosen?.id} onChange={(e) => setCaseId(e.target.value)}>
              {data.cases.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </>
        )}
        <label className="field" htmlFor="notes">What happened, in your own words (optional)</label>
        <textarea id="notes" value={notes} maxLength={3000} onChange={(e) => setNotes(e.target.value)} />
        <p className="small muted">These words stay on your device and go only into the PDF.</p>
        {showsDistress(notes) && <CrisisNote />}
        <button type="button" className="btn" onClick={async () => {
          try {
            const { downloadReport } = await import('../lib/pdf');
            await downloadReport(chosen ?? { name: 'Not recorded', level: 'stop', flags: [], payments: [] }, maskSecrets(notes).text);
          } catch (e) { setError((e as Error).message); }
        }}>Download PDF report</button>
        <ErrorNote message={error} />
      </section>
      <p>If you feel hopeless, <a href={CRISIS_DIRECTORY} target="_blank" rel="noreferrer">find a crisis line in your country</a>.</p>
    </div>
  );
}
