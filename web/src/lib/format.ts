export function formatNumber(value: number | null | undefined, maximumFractionDigits = 0) {
  return new Intl.NumberFormat(undefined, { notation: Math.abs(Number(value ?? 0)) >= 100_000 ? 'compact' : 'standard', maximumFractionDigits }).format(Number(value ?? 0));
}

export function formatPercent(value: number | null | undefined, digits = 1) {
  const number = Number(value ?? 0);
  return `${number.toFixed(digits)}%`;
}

export function formatDate(value?: string | Date | null) {
  if (!value) return 'Not yet';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function relativeTime(value?: string | Date | null) {
  if (!value) return 'Never';
  const date = value instanceof Date ? value : new Date(value);
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const abs = Math.abs(seconds);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  if (abs < 60) return rtf.format(seconds, 'second');
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(seconds / 3600), 'hour');
  return rtf.format(Math.round(seconds / 86400), 'day');
}

export function titleCase(value: string) {
  return value
    .toLowerCase()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function countGroup(rows: Array<{ status?: string; type?: string; _count: number }> | undefined, key: string) {
  return (rows ?? []).filter((row) => row.status === key || row.type === key).reduce((sum, row) => sum + Number(row._count ?? 0), 0);
}
