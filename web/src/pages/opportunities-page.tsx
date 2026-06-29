import { useMutation, useQuery } from '@tanstack/react-query';
import { Filter, Lightbulb, RefreshCw, Sparkles, Target } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PageError, PageLoading } from '@/components/page-state';
import { Badge, Button, Card, CardHeader, EmptyState, MetricCard, PageHeader, SegmentedControl, StatusBadge, Table } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatNumber, titleCase } from '@/lib/format';
import type { Opportunity } from '@/types';

type FilterValue = 'ALL' | 'NEW' | 'APPROVED' | 'IN_PROGRESS';

export function OpportunitiesPage() {
  const { currentWorkspaceId } = useAuth();
  const [filter, setFilter] = useState<FilterValue>('ALL');
  const opportunities = useQuery({ queryKey: ['opportunities', currentWorkspaceId], queryFn: () => api.get<Opportunity[]>(`/workspaces/${currentWorkspaceId}/opportunities`), enabled: Boolean(currentWorkspaceId) });
  const analyze = useMutation({ mutationFn: () => api.post(`/workspaces/${currentWorkspaceId}/opportunities/analyze`), onSuccess: () => opportunities.refetch() });
  const rows = useMemo(() => (opportunities.data ?? []).filter((item) => filter === 'ALL' || item.status === filter), [filter, opportunities.data]);
  if (opportunities.isLoading) return <PageLoading rows={6} />;
  if (opportunities.isError) return <PageError error={opportunities.error} retry={() => opportunities.refetch()} />;
  const high = (opportunities.data ?? []).filter((item) => String(item.priority).toUpperCase() === 'HIGH' || String(item.priority).toUpperCase() === 'CRITICAL').length;
  const technical = (opportunities.data ?? []).filter((item) => item.type === 'TECHNICAL_SEO').length;
  const gaps = (opportunities.data ?? []).filter((item) => item.type === 'CONTENT_GAP').length;
  return <>
    <PageHeader eyebrow="Decision engine" title="SEO opportunities" description="A prioritized queue of technical, content and competitive actions backed by collected evidence." actions={<Button loading={analyze.isPending} onClick={() => analyze.mutate()}><RefreshCw size={15} /> Analyze opportunities</Button>} />
    <div className="grid grid-4"><MetricCard label="Open opportunities" value={formatNumber(opportunities.data?.length ?? 0)} hint="all detected items" icon={<Lightbulb size={17} />} /><MetricCard label="High priority" value={formatNumber(high)} hint="high or critical" icon={<Target size={17} />} /><MetricCard label="Content gaps" value={formatNumber(gaps)} hint="competitor-derived" icon={<Sparkles size={17} />} /><MetricCard label="Technical issues" value={formatNumber(technical)} hint="crawl-derived" icon={<Filter size={17} />} /></div>
    <Card className="section-gap"><CardHeader title="Opportunity queue" description="Review the strongest actions first. Scores combine relevance, evidence and probable impact." action={<SegmentedControl label="Opportunity status" value={filter} onChange={setFilter} options={[{ value: 'ALL', label: 'All' }, { value: 'NEW', label: 'New' }, { value: 'APPROVED', label: 'Approved' }, { value: 'IN_PROGRESS', label: 'In progress' }]} />} />{rows.length ? <Table><thead><tr><th>Recommendation</th><th>Type</th><th>Priority</th><th>Score</th><th>Status</th></tr></thead><tbody>{rows.map((item) => <tr key={item.id}><td><span className="table-title">{item.title}</span><span className="table-subtitle">{item.description || 'Generated from collected site and competitor evidence.'}</span></td><td><Badge tone={item.type === 'CONTENT_GAP' ? 'purple' : item.type === 'TECHNICAL_SEO' ? 'warning' : 'info'}>{titleCase(item.type)}</Badge></td><td><Badge tone={String(item.priority).toUpperCase() === 'CRITICAL' ? 'danger' : String(item.priority).toUpperCase() === 'HIGH' ? 'warning' : 'neutral'}>{String(item.priority)}</Badge></td><td><strong>{Math.round(Number(item.score ?? 0))}</strong></td><td><StatusBadge status={item.status} /></td></tr>)}</tbody></Table> : <EmptyState title="No matching opportunities" description="Change the filter or run a fresh competitor and technical analysis." />}</Card>
  </>;
}
