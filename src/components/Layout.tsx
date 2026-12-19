import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { HomeLockup, LogoIcon } from './Logo';

const ITEMS: [string, string, string][] = [
  ['/', 'Home', 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10'],
  ['/check', 'Check someone', 'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l6 6'],
  ['/cases', 'My cases', 'M3 6h6l2 2h10v11H3z'],
  ['/trusted', 'Trusted people', 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-4 3-6 7-6s7 2 7 6M17 5a3 3 0 0 1 0 6M18 14c2.500.5 4 2.500 4 6'],
  ['/learn', 'Learn the warning signs', 'M4 4h7v16H4zM13 4h7v16h-7z'],
  ['/help', 'Get help', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.400-1 1-1 1.700M12 17v.200'],
  ['/settings', 'Settings and privacy', 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4'],
];

const Icon = ({ d }: { d: string }) => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main">
      <ul className="nav">
        {ITEMS.map(([to, label, d]) => (
          <li key={to}>
            <NavLink to={to} end={to === '/'} onClick={onNavigate} title={label}>
              <Icon d={d} /><span className="label">{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const drawer = useRef<HTMLDialogElement>(null);
  const [rail, setRail] = useState(true);
  const { pathname } = useLocation();
  const first = useRef(true);

  // After moving to a new screen, put focus on its heading for keyboard and screen reader users.
  useEffect(() => {
    drawer.current?.close();
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, 0);
    const h1 = document.querySelector<HTMLElement>('main h1');
    if (h1) { h1.tabIndex = -1; h1.focus(); }
  }, [pathname]);

  const close = () => drawer.current?.close();
  return (
    <div className="shell">
      <a className="skip" href="#content">Skip to the page</a>
      <header className="topbar">
        <button type="button" className="btn quiet" onClick={() => drawer.current?.showModal()} aria-label="Open menu">
          <Icon d="M4 6h16M4 12h16M4 18h16" />
        </button>
        <span aria-hidden="true"><LogoIcon size={40} /></span>
      </header>
      <dialog ref={drawer} className="drawer" aria-label="Menu" onClick={(e) => e.target === e.currentTarget && close()}>
        <div className="drawer-head">
          <HomeLockup onClick={close} />
          <button type="button" className="btn quiet" onClick={close} aria-label="Close menu"><Icon d="M6 6l12 12M18 6L6 18" /></button>
        </div>
        <Nav onNavigate={close} />
      </dialog>
      <div className={rail ? 'sidebar rail' : 'sidebar'}>
        <HomeLockup />
        <button type="button" className="btn quiet rail-only" aria-expanded={!rail} onClick={() => setRail(!rail)} aria-label={rail ? 'Show menu names' : 'Hide menu names'}>
          <Icon d={rail ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} />
        </button>
        <Nav />
      </div>
      <main className="main" id="content" tabIndex={-1}>
        <div className="page">
          {children}
          <footer className="footer-note small muted">
            <p>Second Look gives advice only. It cannot prove who someone is, cannot block a payment, and is not legal or financial advice.</p>
            <p>Sent money? Call your bank now. UK: <a href="tel:159">159</a> or Report Fraud <a href="tel:03001232040">0300 123 2040</a>. US: <a href="https://reportfraud.ftc.gov" target="_blank" rel="noreferrer">reportfraud.ftc.gov</a>. Canada: <a href="tel:18884958501">1-888-495-8501</a>. Elsewhere: your bank and local police.</p>
            <p>Feeling unable to cope? <a href="https://findahelpline.com" target="_blank" rel="noreferrer">findahelpline.com</a> lists free helplines. In danger, call your emergency number.</p>
            <p><Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link> · <Link to="/help">Get help</Link></p>
          </footer>
        </div>
      </main>
    </div>
  );
}
