import clsx from 'clsx';

export function Logo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={clsx('brand', compact && 'brand-compact', className)} aria-label="SearchWeave OS">
      <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden>
        <defs>
          <linearGradient id="searchweave-gradient" x1="4" y1="4" x2="36" y2="36">
            <stop offset="0" stopColor="#5B8CFF" />
            <stop offset="1" stopColor="#7C5CFC" />
          </linearGradient>
        </defs>
        <rect x="3" y="3" width="34" height="34" rx="11" fill="url(#searchweave-gradient)" />
        <path d="M11 13.5c5.2-3.1 12.8-2.2 18 1.3M10.5 20c6.3-3.4 13.7-3.4 20 0M11 26.5c5.2 3.1 12.8 2.2 18-1.3" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M14.5 10.8c-2.4 5.6-2.4 12.8 0 18.4M25.5 10.8c2.4 5.6 2.4 12.8 0 18.4" fill="none" stroke="white" strokeOpacity=".82" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {!compact ? <div className="brand-copy"><strong>SearchWeave</strong><span>OS</span></div> : null}
    </div>
  );
}
