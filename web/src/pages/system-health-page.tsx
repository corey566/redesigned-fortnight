import { useQuery } from '@tanstack/react-query';
import { Activity, Bot, CheckCircle2, Database, HardDrive, RefreshCw, Server, Workflow } from 'lucide-react';
import { PageError, PageLoading } from '@/components/page-state';
import { Button, Card, CardHeader, MetricCard, PageHeader, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate } from '@/lib/format';

type Health = { status: string; service: string; time: string };
type AiHealth = { ok: boolean; provider?: string; model?: string; error?: string };
type ServerRecord = { id: string; name: string; hostname: string; status: string; lastSeenAt?: string | null; metrics?: Record<string, unknown> };

export function SystemHealthPage() {
  const { currentWorkspaceId } = useAuth();
  const health = useQuery({ queryKey: ['health'], queryFn: () => api.get<Health>('/health'), refetchInterval: 30_000 });
  const ai = useQuery({ queryKey: ['ai-health', currentWorkspaceId], queryFn: () => api.get<AiHealth>(`/workspaces/${currentWorkspaceId}/ai/health`), enabled: Boolean(currentWorkspaceId), refetchInterval: 60_000, retry: false });
  const servers = useQuery({ queryKey: ['servers', currentWorkspaceId], queryFn: () => api.get<ServerRecord[]>(`/workspaces/${currentWorkspaceId}/servers`), enabled: Boolean(currentWorkspaceId), refetchInterval: 15_000 });
  if (health.isLoading || servers.isLoading) return <PageLoading rows={6} />;
  if (health.isError || servers.isError) return <PageError error={health.error || servers.error} retry={() => { health.refetch(); servers.refetch(); }} />;
  const online = servers.data?.filter((item) => item.status === 'ONLINE').length ?? 0;
  return <>
    <PageHeader eyebrow="Diagnostics" title="System health" description="Live status for the control API, local AI and registered remote agents." actions={<Button variant="secondary" onClick={() => { health.refetch(); ai.refetch(); servers.refetch(); }}><RefreshCw size={15} /> Run checks</Button>} />
    <div className="grid grid-4"><MetricCard label="Control API" value={health.data?.status === 'ok' ? 'Healthy' : 'Unavailable'} hint={health.data?.service} icon={<Database size={17} />} /><MetricCard label="AI runtime" value={ai.data?.ok ? 'Healthy' : 'Unavailable'} hint={ai.data?.provider || 'Internal AI'} icon={<Bot size={17} />} /><MetricCard label="Remote agents" value={`${online}/${servers.data?.length ?? 0}`} hint="servers online" icon={<Server size={17} />} /><MetricCard label="Queue model" value="Durable" hint="PostgreSQL + BullMQ" icon={<Workflow size={17} />} /></div>
    <div className="grid grid-2 section-gap"><Card><CardHeader title="Core services" description="Essential platform services and their latest check." /><div className="health-service-list"><div><span><Database size={17} /></span><div><strong>PostgreSQL</strong><small>Primary application and SEO database</small></div><StatusBadge status={health.data?.status === 'ok' ? 'HEALTHY' : 'ERROR'} /></div><div><span><Activity size={17} /></span><div><strong>Control API</strong><small>Checked {formatDate(health.data?.time)}</small></div><StatusBadge status={health.data?.status === 'ok' ? 'HEALTHY' : 'ERROR'} /></div><div><span><Bot size={17} /></span><div><strong>AI provider</strong><small>{ai.data?.ok ? `${ai.data.provider} · ${ai.data.model}` : ai.data?.error || 'No response'}</small></div><StatusBadge status={ai.data?.ok ? 'HEALTHY' : 'ERROR'} /></div><div><span><HardDrive size={17} /></span><div><strong>Persistent storage</strong><small>Container volumes and configured host mounts</small></div><StatusBadge status="CONNECTED" /></div></div></Card><Card><CardHeader title="Remote agents" description="Heartbeat status from deployment and worker servers." /><div className="health-service-list">{servers.data?.length ? servers.data.map((server) => <div key={server.id}><span><Server size={17} /></span><div><strong>{server.name}</strong><small>{server.hostname} · {formatDate(server.lastSeenAt)}</small></div><StatusBadge status={server.status} /></div>) : <div className="health-empty"><CheckCircle2 size={20} /><p>No remote agents are required for a single-server installation.</p></div>}</div></Card></div>
  </>;
}
