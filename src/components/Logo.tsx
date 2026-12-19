import { Link } from 'react-router-dom';

/** Same shapes as public/logo-icon.svg. Decorative unless it is given a label. */
export function LogoIcon({ size = 40, label }: { size?: number; label?: string }) {
  return (
    <svg className="logo-icon" width={size} height={size} viewBox="0 0 120 120"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} focusable="false">
      <rect width="120" height="120" rx="30" fill="#12294D" />
      <rect className="outline" width="120" height="120" rx="30" fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      <circle cx="47" cy="60" r="25" fill="none" stroke="#FFFFFF" strokeWidth="7" />
      <circle cx="73" cy="60" r="25" fill="none" stroke="#2BD9A0" strokeWidth="7" />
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
        <LogoIcon size={72} />
        <Wordmark tagline />
      </div>
    </div>
  );
}
