import { useParams } from 'react-router-dom';
import { CORE_RULE, FLAG_BY_ID, LEVEL_TEXT } from '../../shared/flags';
import { LargeLockup } from '../components/Logo';
import { ErrorNote, Loading, Pill, useLoad } from '../components/ui';
import { api } from '../lib/api';

/** Read-only summary for a trusted person. */
export function Shared() {
  const { token } = useParams();
  const { data, error } = useLoad(() => api.shared(token!));
  return (
    <main className="main">
      <div className="page stack">
        <LargeLockup />
        <ErrorNote message={error} />
        {!data && !error && <Loading />}
        {data && (
          <>
            <h1>Someone asked for your opinion</h1>
            <p>It is about {data.personName ? <strong>{data.personName}</strong> : 'a person'}, who they met online. Please be kind. Feeling embarrassed stops many people from asking.</p>
            <div className={`banner ${data.level}`}><Pill level={data.level} /><h2>{LEVEL_TEXT[data.level].headline}</h2></div>
            <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>
              {data.flags.map((f) => (
                <li key={f.id} className="card">
                  <h3>{FLAG_BY_ID.get(f.id)?.title}</h3>
                  <p>{FLAG_BY_ID.get(f.id)?.explain}</p>
                  {f.quotes.map((q) => <blockquote key={q}>“{q}”</blockquote>)}
                </li>
              ))}
            </ul>
            <p className="note"><strong>{CORE_RULE}</strong> This tool cannot verify who anyone is.</p>
          </>
        )}
      </div>
    </main>
  );
}
