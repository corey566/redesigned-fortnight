import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { AlertCircle, ArrowDownRight, ArrowUpRight, Inbox, LoaderCircle } from 'lucide-react';
import clsx from 'clsx';

export function Button({ className, variant = 'primary', size = 'md', loading, children, disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md' | 'lg' | 'icon'; loading?: boolean }) {
  return (
    <button className={clsx('button', `button-${variant}`, `button-${size}`, className)} disabled={disabled || loading} {...props}>
      {loading ? <LoaderCircle size={16} className="spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

export function IconButton({ label, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" className={clsx('icon-button', className)} aria-label={label} title={label} {...props} />;
}

export function Card({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <section className={clsx('card', className)} {...props}>{children}</section>;
}

export function CardHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="card-header">
      <div>
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
      </div>
      {action ? <div className="card-header-action">{action}</div> : null}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <div className="page-title-wrap">
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  );
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'positive' | 'warning' | 'danger' | 'info' | 'purple' }) {
  return <span className={clsx('badge', `badge-${tone}`)}>{children}</span>;
}

export function StatusBadge({ status }: { status?: string | null }) {
  const value = String(status ?? 'UNKNOWN').toUpperCase();
  const tone = ['ACTIVE', 'CONNECTED', 'ONLINE', 'SUCCEEDED', 'PUBLISHED', 'HEALTHY', 'COMPLETED', 'EXECUTED'].includes(value)
    ? 'positive'
    : ['FAILED', 'ERROR', 'OFFLINE', 'REJECTED', 'EXPIRED'].includes(value)
      ? 'danger'
      : ['PENDING', 'RUNNING', 'QUEUED', 'CONNECTING', 'DEPLOYING', 'IN_PROGRESS'].includes(value)
        ? 'warning'
        : 'neutral';
  return <Badge tone={tone}>{value.replaceAll('_', ' ')}</Badge>;
}

export function MetricCard({ label, value, change, hint, icon }: { label: string; value: ReactNode; change?: number; hint?: string; icon?: ReactNode }) {
  const positive = Number(change ?? 0) >= 0;
  return (
    <Card className="metric-card">
      <div className="metric-card-top">
        <span>{label}</span>
        {icon ? <span className="metric-icon">{icon}</span> : null}
      </div>
      <strong>{value}</strong>
      <div className="metric-footer">
        {change !== undefined ? (
          <span className={positive ? 'change-positive' : 'change-negative'}>
            {positive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
            {Math.abs(change).toFixed(1)}%
          </span>
        ) : null}
        {hint ? <span>{hint}</span> : null}
      </div>
    </Card>
  );
}

export function Field({ label, hint, error, children, required }: { label: string; hint?: string; error?: string; children: ReactNode; required?: boolean }) {
  return (
    <label className="field">
      <span className="field-label">{label}{required ? <b aria-hidden> *</b> : null}</span>
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={clsx('input', props.className)} {...props} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={clsx('input select', props.className)} {...props} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={clsx('input textarea', props.className)} {...props} />;
}

export function EmptyState({ title, description, action, compact = false }: { title: string; description: string; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={clsx('empty-state', compact && 'empty-state-compact')}>
      <span className="empty-icon"><Inbox size={22} /></span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action ? <div>{action}</div> : null}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, retry }: { title?: string; message?: string; retry?: () => void }) {
  return (
    <div className="error-state" role="alert">
      <AlertCircle size={22} />
      <div><h3>{title}</h3><p>{message || 'The request could not be completed.'}</p></div>
      {retry ? <Button variant="secondary" size="sm" onClick={retry}>Try again</Button> : null}
    </div>
  );
}

export function LoadingState({ rows = 3 }: { rows?: number }) {
  return <div className="loading-stack" aria-label="Loading">{Array.from({ length: rows }, (_, index) => <div className="skeleton" key={index} />)}</div>;
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const safe = Math.min(100, Math.max(0, Number(value || 0)));
  return (
    <div className="progress-wrap">
      {label ? <div className="progress-label"><span>{label}</span><strong>{safe}%</strong></div> : null}
      <div className="progress-track"><span style={{ width: `${safe}%` }} /></div>
    </div>
  );
}

export function SegmentedControl<T extends string>({ value, options, onChange, label }: { value: T; options: Array<{ value: T; label: string }>; onChange: (value: T) => void; label: string }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button type="button" role="radio" aria-checked={value === option.value} className={value === option.value ? 'active' : ''} key={option.value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Table({ children }: { children: ReactNode }) {
  return <div className="table-scroll"><table className="data-table">{children}</table></div>;
}

export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return <div className="key-value"><span>{label}</span><strong>{value}</strong></div>;
}
