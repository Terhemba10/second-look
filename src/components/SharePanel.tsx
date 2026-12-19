import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LEVEL_TEXT } from '../../shared/flags';
import { api } from '../lib/api';
import type { CaseData } from '../lib/types';
import { Choice, ErrorNote, useLoad } from './ui';

export function SharePanel({ data }: { data: CaseData }) {
  const [quotes, setQuotes] = useState(false);
  const [link, setLink] = useState<{ url: string; token: string; id: string; days: number } | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const { data: trusted } = useLoad(api.trusted);

  async function run(action: () => Promise<void>) {
    setError(''); setStatus('');
    try { await action(); } catch (e) { setError((e as Error).message); }
  }

  const create = () => run(async () => {
    const r = await api.share({
      personName: data.name, level: data.level,
      flags: data.flags.map((f) => ({ id: f.id, quotes: quotes ? f.quotes : [] })),
    });
    setLink({ ...r, url: `${location.origin}/shared/${r.token}` });
  });

  const message = link ? `Can you take a second look with me? The result was "${LEVEL_TEXT[data.level].label}": ${link.url}` : '';

  return (
    <section className="card" aria-labelledby="share" ref={(el) => el?.scrollIntoView({ block: 'nearest' })}>
      <h2 id="share">Share with someone you trust</h2>
      <p>Nothing is sent until you choose. They see the result, the name used and the warning signs. They never see your whole chat.</p>
      {!link ? (
        <>
          <Choice type="checkbox" name="quotes" checked={quotes} onChange={setQuotes}>Also include the short message quotes</Choice>
          <div className="row">
            <button type="button" className="btn" onClick={create}>Make a private link</button>
            <button type="button" className="btn ghost" onClick={() => run(async () => (await import('../lib/pdf')).downloadReport({ ...data, chatText: undefined, flags: data.flags.map((f) => ({ id: f.id, quotes: quotes ? f.quotes : [] })) }))}>Download a PDF instead</button>
          </div>
        </>
      ) : (
        <div className="stack">
          <label className="field" htmlFor="link">Private link (works for {link.days} days)</label>
          <input id="link" type="text" readOnly value={link.url} onFocus={(e) => e.target.select()} />
          <div className="row">
            <button type="button" className="btn" onClick={() => run(async () => { await navigator.clipboard.writeText(link.url); setStatus('Link copied.'); })}>Copy link</button>
            {'share' in navigator && <button type="button" className="btn ghost" onClick={() => void navigator.share({ text: message }).catch(() => {})}>Send with my phone</button>}
            <a className="btn ghost" href={`mailto:?subject=${encodeURIComponent('Can you take a second look with me?')}&body=${encodeURIComponent(message)}`}>Email it myself</a>
            <button type="button" className="btn quiet" onClick={() => run(async () => { await api.unshare(link.id); setLink(null); setStatus('Link turned off.'); })}>Turn off link</button>
          </div>
          {trusted?.people.filter((p) => p.email).map((p) => (
            <button key={p.id} type="button" className="btn ghost" onClick={() => run(async () => { await api.shareEmail(p.id, link.token); setStatus(`Sent to ${p.name}.`); })}>Email {p.name} for me</button>
          ))}
        </div>
      )}
      <p role="status">{status}</p>
      <ErrorNote message={error} />
      <p className="small muted"><Link to="/trusted">Manage trusted people</Link></p>
    </section>
  );
}
