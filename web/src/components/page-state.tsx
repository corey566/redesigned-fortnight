import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button, Card } from './ui';

export function PageLoading({ rows = 5 }: { rows?: number }) {
  return <Card><div className="loading-stack">{Array.from({ length: rows }).map((_, index) => <div className="skeleton" key={index} />)}</div></Card>;
}

export function PageError({ error, retry }: { error: unknown; retry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Something went wrong while loading this page.';
  return (
    <div className="error-state" role="alert">
      <AlertTriangle size={20} />
      <div><h3>Could not load data</h3><p>{message}</p></div>
      {retry ? <Button variant="secondary" size="sm" onClick={retry}><RotateCw size={14} /> Retry</Button> : null}
    </div>
  );
}
