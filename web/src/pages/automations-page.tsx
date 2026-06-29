import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Ban, CheckCircle2, Clock3, Play, RefreshCw, RotateCcw, XCircle } from 'lucide-react';
import { useState } from 'react';
import { PageError, PageLoading } from '@/components/page-state';
import { Badge, Button, Card, CardHeader, EmptyState, MetricCard, PageHeader, ProgressBar, SegmentedControl, StatusBadge, Table } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, formatNumber, titleCase } from '@/lib/format';
import type { JobRecord } from '@/types';

type JobFilter = 'ALL' | 'RUNNING' | 'QUEUED' | 'SUCCEEDED' | 'FAILED';
type Approval = { id: string; actionType: string; status: string; reason?: string | null; createdAt: string; payload?: { args?: Record<string, unknown> } | null };

export function AutomationsPage() {
  const { currentWorkspaceId, currentWorkspace, refresh } = useAuth();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<JobFilter>('ALL');
  const jobs = useQuery({ queryKey: ['jobs', currentWorkspaceId], queryFn: () => api.get<JobRecord[]>(`/workspaces/${currentWorkspaceId}/jobs`), enabled: Boolean(currentWorkspaceId), refetchInterval: 5_000 });
  const approvals = useQuery({ queryKey: ['agent-approvals', currentWorkspaceId], queryFn: () => api.get<Approval[]>(`/workspaces/${currentWorkspaceId}/agent/approvals`), enabled: Boolean(currentWorkspaceId), refetchInterval: 10_000 });
  const jobAction = useMutation({ mutationFn: ({ id, action }: { id: string; action: 'cancel' | 'retry' }) => api.post(`/workspaces/${currentWorkspaceId}/jobs/${id}/${action}`), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['jobs', currentWorkspaceId] }) });
  const decide = useMutation({ mutationFn: ({ id, approve }: { id: string; approve: boolean }) => api.post(`/workspaces/${currentWorkspaceId}/agent/approvals/${id}/decision`, { approve }), onSuccess: () => approvals.refetch() });
  const pause = useMutation({ mutationFn: () => api.patch(`/workspaces/${currentWorkspaceId}`, { automationPaused: !currentWorkspace?.automationPaused }), onSuccess: refresh });
  if (jobs.isLoading) return <PageLoading rows={7} />;
  if (jobs.isError) return <PageError error={jobs.error} retry={() => jobs.refetch()} />;
  const rows = (jobs.data ?? []).filter((job) => filter === 'ALL' || job.status === filter);
  const count = (status: string) => jobs.data?.filter((job) => job.status === status).length ?? 0;
  return <>
    <PageHeader eyebrow="Workflow engine" title="Automations" description="Monitor queued work, retries, failures and agent actions from one interruptible pipeline." actions={<><Button variant="secondary" onClick={() => jobs.refetch()}><RefreshCw size={15} /> Refresh</Button><Button variant={currentWorkspace?.automationPaused ? 'primary' : 'danger'} loading={pause.isPending} onClick={() => pause.mutate()}>{currentWorkspace?.automationPaused ? <><Play size={15} /> Resume automation</> : <><Ban size={15} /> Pause automation</>}</Button></>} />
    <div className="grid grid-4"><MetricCard label="Running" value={formatNumber(count('RUNNING'))} hint="active workers" icon={<Activity size={17} />} /><MetricCard label="Queued" value={formatNumber(count('QUEUED'))} hint="waiting to start" icon={<Clock3 size={17} />} /><MetricCard label="Completed" value={formatNumber(count('SUCCEEDED'))} hint="recent history" icon={<CheckCircle2 size={17} />} /><MetricCard label="Failed" value={formatNumber(count('FAILED'))} hint="requires review" icon={<XCircle size={17} />} /></div>
    {approvals.data?.some((item) => item.status === 'PENDING') ? <Card className="section-gap"><CardHeader title="Pending approvals" description="The agent paused these actions because your workspace policy requires a decision." /><div className="approval-grid">{approvals.data.filter((item) => item.status === 'PENDING').map((item) => <div className="approval-list-card" key={item.id}><div><Badge tone="warning">Approval required</Badge><span>{formatDate(item.createdAt)}</span></div><h3>{titleCase(item.actionType)}</h3><p>{item.reason || JSON.stringify(item.payload?.args ?? {}).slice(0, 220)}</p><footer><Button size="sm" variant="secondary" onClick={() => decide.mutate({ id: item.id, approve: false })}>Reject</Button><Button size="sm" onClick={() => decide.mutate({ id: item.id, approve: true })}>Approve</Button></footer></div>)}</div></Card> : null}
    <Card className="section-gap"><CardHeader title="Job monitor" description="Background jobs persist in PostgreSQL and use Valkey/BullMQ for execution." action={<SegmentedControl label="Job status" value={filter} onChange={setFilter} options={[{ value: 'ALL', label: 'All' }, { value: 'RUNNING', label: 'Running' }, { value: 'QUEUED', label: 'Queued' }, { value: 'SUCCEEDED', label: 'Done' }, { value: 'FAILED', label: 'Failed' }]} />} />{rows.length ? <Table><thead><tr><th>Job</th><th>Status</th><th>Progress</th><th>Created</th><th>Controls</th></tr></thead><tbody>{rows.map((job) => <tr key={job.id}><td><span className="table-title">{titleCase(job.type)}</span>{job.error ? <span className="table-subtitle table-error">{job.error}</span> : null}</td><td><StatusBadge status={job.status} /></td><td><div className="job-progress"><ProgressBar value={job.progress ?? (job.status === 'SUCCEEDED' ? 100 : 0)} /></div></td><td>{formatDate(job.createdAt)}</td><td>{['QUEUED', 'RUNNING'].includes(job.status) ? <Button size="sm" variant="secondary" onClick={() => jobAction.mutate({ id: job.id, action: 'cancel' })}><Ban size={13} /> Cancel</Button> : ['FAILED', 'CANCELLED'].includes(job.status) ? <Button size="sm" variant="secondary" onClick={() => jobAction.mutate({ id: job.id, action: 'retry' })}><RotateCcw size={13} /> Retry</Button> : <Badge tone="neutral">Complete</Badge>}</td></tr>)}</tbody></Table> : <EmptyState title="No jobs match this filter" description="Run a crawl, synchronization, analysis or AI task to populate the automation queue." />}</Card>
  </>;
}
