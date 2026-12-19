import { Link } from 'react-router-dom';

/** Same shapes as public/logo-icon.svg. Decorative when the wordmark is next to it. */
export function LogoIcon({ size = 40, label }: { size?: number; label?: string }) {
  return (
    <svg className="logo-icon" width={size} height={size} viewBox="0 0 120 120" style={{ margin: 0 }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} focusable="false">
      <rect x="0" y="0" width="120" height="120" rx="28" fill="#0F5C6E" />
      <rect className="ring" x="0" y="0" width="120" height="120" rx="28" fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <circle cx="52" cy="52" r="28" fill="#FFFFFF" fillOpacity="0.12" stroke="#FFFFFF" strokeWidth="8" />
      <line x1="73" y1="73" x2="97" y2="97" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" />
      <path d="M52 66 C 38 56, 36 46, 42 42 C 47 38.5, 52 42, 52 46 C 52 42, 57 38.5, 62 42 C 68 46, 66 56, 52 66 Z" fill="#F26B5B" />
      <polyline points="45,51 50,56 59,46" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Wordmark({ tagline }: { tagline?: boolean }) {
  return (
    <span className="wordmark">
      <span><span className="w1">Second</span> <span className="w2">Look</span></span>
      {tagline && <span className="tagline">A calm second opinion</span>}
    </span>
  );
}

export function HomeLockup({ onClick }: { onClick?: () => void }) {
  return (
    <Link to="/" className="lockup" aria-label="Second Look home" onClick={onClick}>
      <LogoIcon />
      <Wordmark />
    </Link>
  );
}

export function LargeLockup() {
  return (
    <div className="centre">
      <div className="lockup large">
        <LogoIcon size={96} />
        <Wordmark tagline />
      </div>
    </div>
  );
}
