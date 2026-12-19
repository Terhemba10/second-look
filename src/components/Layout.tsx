import { BookOpen, FolderOpen, House, LifeBuoy, Menu, Search, Settings, Users, X, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Helplines } from './Helplines';
import { HomeLockup, LogoIcon } from './Logo';

const ITEMS: [string, string, LucideIcon][] = [
  ['/', 'Home', House],
  ['/check', 'Check someone', Search],
  ['/cases', 'My cases', FolderOpen],
  ['/trusted', 'Trusted people', Users],
  ['/learn', 'Learn', BookOpen],
  ['/help', 'Get help', LifeBuoy],
  ['/settings', 'Settings and privacy', Settings],
];
/** Screens made of lists or cards use the wider column; forms and reading stay narrow. */
const WIDE = ['/', '/cases', '/learn'];

const SidebarItem = ({ to, label, icon: Icon, onClick }: { to: string; label: string; icon: LucideIcon; onClick?: () => void }) => (
  <li>
    <NavLink to={to} end={to === '/'} onClick={onClick}>
      <Icon size={22} aria-hidden="true" /><span>{label}</span>
    </NavLink>
  </li>
);

const Nav = ({ onNavigate }: { onNavigate?: () => void }) => (
  <nav aria-label="Main">
    <ul className="nav">
      {ITEMS.map(([to, label, icon]) => <SidebarItem key={to} to={to} label={label} icon={icon} onClick={onNavigate} />)}
    </ul>
  </nav>
);

export function Layout({ children }: { children: ReactNode }) {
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
          <Menu size={24} aria-hidden="true" />
        </button>
        <LogoIcon size={40} />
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
      <main className="main" id="content" tabIndex={-1}>
        <div className={WIDE.includes(pathname) ? 'page wide' : 'page'}>
          {children}
          <footer className="footer stack-sm">
            <p>Second Look gives advice only. It cannot prove who someone is, cannot block a payment, and is not legal or financial advice.</p>
            {/* Home shows the helplines in their own card. */}
            {pathname !== '/' && <Helplines />}
            <p className="row"><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link><Link to="/help">Get help</Link></p>
          </footer>
        </div>
      </main>
    </div>
  );
}
