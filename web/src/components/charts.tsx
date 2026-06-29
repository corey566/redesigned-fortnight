import { useId } from 'react';

export function Sparkline({ values, height = 48 }: { values: number[]; height?: number }) {
  const id = useId().replaceAll(':', '');
  const safe = values.length > 1 ? values : [0, 0];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const range = max - min || 1;
  const width = 240;
  const points = safe.map((value, index) => {
    const x = (index / (safe.length - 1)) * width;
    const y = height - ((value - min) / range) * (height - 8) - 4;
    return `${x},${y}`;
  }).join(' ');
  const fillPoints = `0,${height} ${points} ${width},${height}`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="sparkline" role="img" aria-label="Trend chart">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity=".26" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={fillPoints} fill={`url(#${id})`} />
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Donut({ value, label, size = 112 }: { value: number; label: string; size?: number }) {
  const normalized = Math.max(0, Math.min(100, value));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dash = circumference * normalized / 100;
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg viewBox="0 0 104 104" aria-hidden>
        <circle cx="52" cy="52" r={radius} className="donut-track" />
        <circle cx="52" cy="52" r={radius} className="donut-value" strokeDasharray={`${dash} ${circumference - dash}`} />
      </svg>
      <div><strong>{Math.round(normalized)}</strong><span>{label}</span></div>
    </div>
  );
}

export function MiniBars({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="mini-bars" aria-label="Activity bar chart">
      {values.map((value, index) => <span key={`${index}-${value}`} style={{ height: `${Math.max(8, value / max * 100)}%` }} />)}
    </div>
  );
}
