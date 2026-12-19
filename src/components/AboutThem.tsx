import { useState, type ReactNode } from 'react';
import { CANNOT_CHECK, consistency, selfLinks, told } from '../../shared/about';
import { FACE_SWAP_WARNING, REAL_WORLD_TESTS } from '../../shared/links';
import type { CheckInput, CheckResult } from '../../shared/types';
import { Button, Note } from './ui';

/** "What you told me about them": their details, anything that does not fit, and checks to do yourself. */
export function AboutThem({ result, input, form }: { result: CheckResult; input: CheckInput; form?: (close: () => void) => ReactNode }) {
  const [editing, setEditing] = useState(false);
  const rows = told(input);
  const odd = consistency(input, result.messages);

  return (
    <section className="card stack-sm" aria-labelledby="about-them">
      <h2 id="about-them">What you told me about them</h2>
      {rows.length ? (
        <dl className="told">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      ) : <p>Nothing yet. Their name, job or where they say they are can help me point out what does not fit.</p>}
      {odd.length > 0 && (
        <>
          <h3>Worth asking about</h3>
          <ul>{odd.map((o) => <li key={o}>{o}</li>)}</ul>
        </>
      )}
      <p><strong>What I cannot check:</strong> {CANNOT_CHECK}</p>
      <h3>Checks you can do yourself</h3>
      <ul className="self-links">
        {selfLinks(input.about).map((l) => <li key={l.title}><a href={l.url} target="_blank" rel="noopener noreferrer">{l.title}</a></li>)}
      </ul>
      <p className="small muted">These open in your browser. Finding nothing does not mean someone is who they say they are.</p>
      <details>
        <summary>How to do a live, unscripted video call</summary>
        <ul>{REAL_WORLD_TESTS.map((t) => <li key={t}>{t}</li>)}</ul>
        <Note warn><p>{FACE_SWAP_WARNING}</p></Note>
      </details>
      {form && (
        <>
          <Button variant="secondary" aria-expanded={editing} onClick={() => setEditing(!editing)}>{rows.length ? 'Change details' : 'Add details'}</Button>
          {editing && form(() => setEditing(false))}
        </>
      )}
    </section>
  );
}
