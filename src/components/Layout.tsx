import { BookOpen, CircleHelp, FolderOpen, Info, LifeBuoy, Menu, Moon, Plus, Settings, Shield, Sun, Trash2, Users, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LEVEL_TEXT } from '../../shared/flags';
import { removeHistory, useHistory, type PastCheck } from '../lib/history';
import { useApp } from '../lib/state';
import { BUILD } from '../lib/version';
import { Helplines } from './Helplines';
import { HomeLockup } from './Logo';

const ITEMS: [string, string, LucideIcon][] = [
  ['/cases', 'My cases', FolderOpen],
  ['/trusted', 'Trusted people', Users],
  ['/learn', 'Learn', BookOpen],
  ['/help', 'Helplines', LifeBuoy],
  ['/privacy', 'Privacy', Shield],
  ['/settings', 'Settings', Settings],
  ['/about', 'About', Info],
];
/** Screens made of lists or cards use the wider column; forms and reading stay narrow. */
const WIDE = ['/about', '/cases', '/learn'];

export const historyTitle = (x: PastCheck) =>
  `Check on ${new Date(x.at).toLocaleDateString('en-GB', { month: 'short', day: 'numeric' })}: ${LEVEL_TEXT[x.result.level].label}`;

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const history = useHistory();
  const { reset } = useApp();
  const navigate = useNavigate();
  return (
    <nav aria-label="Main" className="stack">
      <button type="button" className="btn newchat" onClick={() => { reset(); navigate('/check'); onNavigate?.(); }}>
        <Plus size={22} aria-hidden="true" />New check
      </button>
      {history.length > 0 && (
        <ul className="nav history" aria-label="Past checks">
          {history.map((x) => (
            <li key={x.id}>
              <NavLink to={`/history/${x.id}`} onClick={onNavigate}>{historyTitle(x)}</NavLink>
              <button type="button" className="icon-btn" aria-label={`Delete ${historyTitle(x)}`} onClick={() => removeHistory(x.id)}><Trash2 size={20} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
      )}
      <ul className="nav">
        {ITEMS.map(([to, label, Icon]) => (
          <li key={to}>
            <NavLink to={to} onClick={onNavigate}><Icon size={22} aria-hidden="true" /><span>{label}</span></NavLink>
          </li>
        ))}
        <li>
          <Link to="/settings#delete" onClick={onNavigate}><Trash2 size={22} aria-hidden="true" /><span>Delete all my data</span></Link>
        </li>
      </ul>
    </nav>
  );
}

/** Desktop only; phones have the same controls in Settings. */
function Toolbar() {
  const { theme, setTheme, size, setSize } = useApp();
  return (
    <aside className="toolbar" aria-label="Display settings">
      <button type="button" className="icon-btn" aria-label="A+ bigger text" disabled={size >= 2} onClick={() => setSize(size + 1)}>A+</button>
      <button type="button" className="icon-btn" aria-label="A- smaller text" disabled={size <= 0} onClick={() => setSize(size - 1)}>A-</button>
      <button type="button" className="icon-btn" aria-label={theme === 'dark' ? 'Use light mode' : 'Use dark mode'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
        {theme === 'dark' ? <Sun size={22} aria-hidden="true" /> : <Moon size={22} aria-hidden="true" />}
      </button>
      <Link className="icon-btn" to="/help" aria-label="Help"><CircleHelp size={22} aria-hidden="true" /></Link>
    </aside>
  );
}

export function Layout({ children, chat }: { children: ReactNode; chat?: boolean }) {
  const drawer = useRef<HTMLDialogElement>(null);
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
        <button type="button" className="icon-btn" onClick={() => drawer.current?.showModal()} aria-label="Open menu">
          <Menu size={26} aria-hidden="true" />
        </button>
        {/* The logo appears once on a phone, as the guide's picture in the chat. */}
        <span className="brand">Second <strong>Look</strong></span>
      </header>
      <dialog ref={drawer} className="drawer" aria-label="Menu" onClick={(e) => e.target === e.currentTarget && close()}>
        <div className="drawer-head">
          <HomeLockup onClick={close} />
          <button type="button" className="icon-btn" onClick={close} aria-label="Close menu"><X size={24} aria-hidden="true" /></button>
        </div>
        <Nav onNavigate={close} />
      </dialog>
      <aside className="sidebar" aria-label="Sidebar">
        <HomeLockup />
        <Nav />
      </aside>
      <main className={chat ? 'main chatting' : 'main'} id="content" tabIndex={-1}>
        <div className={WIDE.includes(pathname) ? 'page wide' : 'page'}>
          {children}
          {!chat && (
            <footer className="footer stack-sm">
              <p>Second Look gives advice only. It cannot prove who someone is, cannot block a payment, and is not legal or financial advice.</p>
              {/* The landing page shows the helplines in their own card. */}
              {pathname !== '/about' && pathname !== '/' && <Helplines />}
              <p className="row"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/help">Get help</Link></p>
              <p>Version {BUILD}</p>
            </footer>
          )}
        </div>
      </main>
      <Toolbar />
    </div>
  );
}
