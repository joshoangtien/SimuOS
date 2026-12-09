export function Logo({ small }: { small?: boolean }) {
  return (
    <div className={`pf-logo ${small ? 'small' : ''}`}>
      <svg viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="url(#pfg)" />
        <rect x="6.5" y="8" width="19" height="13" rx="2" fill="none" stroke="#fff" strokeWidth="2" />
        <path d="M12 25.5h8" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        <defs>
          <linearGradient id="pfg" x1="0" y1="0" x2="32" y2="32">
            <stop stopColor="#6366f1" />
            <stop offset="1" stopColor="#0ea5e9" />
          </linearGradient>
        </defs>
      </svg>
      <span>SimuOS</span>
    </div>
  );
}
