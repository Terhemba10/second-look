// Original drawings for the empty chat and the landing page. Decorative only.
const frame = { viewBox: '0 0 96 96', fill: 'none', stroke: 'var(--art-ink)', strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

const PhoneFlag = () => (
  <svg {...frame}>
    <rect x="18" y="8" width="44" height="80" rx="9" />
    <path d="M27 26h22a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H35l-8 6z" />
    <path d="M28 62h18M28 72h12" />
    <path d="M68 82V40" />
    <path d="M68 42h20l-7 8 7 8H68z" fill="var(--art-flag)" stroke="var(--art-flag)" />
  </svg>
);
const PauseClock = () => (
  <svg {...frame}>
    <circle cx="48" cy="52" r="34" />
    <path d="M38 8h20M48 8v10M76 24l6-6" />
    <path d="M40 40v24M56 40v24" stroke="var(--art-accent)" strokeWidth="8" />
  </svg>
);
const NoGiftCard = () => (
  <svg {...frame}>
    <rect x="10" y="26" width="76" height="48" rx="8" />
    <path d="M10 44h76M38 26v48" />
    <path d="M38 44c-14 0-16-16-6-16 6 0 6 10 6 16 0-6 0-16 6-16 10 0 8 16-6 16" />
    <path d="M14 82L82 14" stroke="var(--art-flag)" strokeWidth="8" />
  </svg>
);

export const Art = () => (
  <div className="art"><PhoneFlag /><PauseClock /><NoGiftCard /></div>
);
