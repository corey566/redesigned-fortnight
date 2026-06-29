import { useQuery } from '@tanstack/react-query';
import { Eye, MousePointerClick, RefreshCw, TrendingUp, Users } from 'lucide-react';
import { useState } from 'react';
import { Sparkline } from '@/components/charts';
import { PageError, PageLoading } from '@/components/page-state';
import { Badge, Button, Card, CardHeader, EmptyState, MetricCard, PageHeader, SegmentedControl, Table } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, formatNumber, formatPercent } from '@/lib/format';

type Summary = { search?: { clicks?: number; impressions?: number; ctr?: number; averagePosition?: number }; analytics?: Record<string, number> };
type SearchMetric = { id: string; date: string; dimensions?: Record<string, unknown>; clicks: number; impressions: number; ctr: number; position: number };
type AnalyticsMetric = { id: string; date: string; dimensions?: Record<string, unknown>; metrics?: Record<string, unknown> };
type Mode = 'search' | 'traffic';

export function AnalyticsPage() {
  const { currentWorkspaceId } = useAuth();
  const [mode, setMode] = useState<Mode>('search');
  const summary = useQuery({ queryKey: ['performance-summary', currentWorkspaceId], queryFn: () => api.get<Summary>(`/workspaces/${currentWorkspaceId}/performance/summary`), enabled: Boolean(currentWorkspaceId) });
  const search = useQuery({ queryKey: ['performance-search', currentWorkspaceId], queryFn: () => api.get<SearchMetric[]>(`/workspaces/${currentWorkspaceId}/performance/search?limit=100`), enabled: Boolean(currentWorkspaceId) });
  const analytics = useQuery({ queryKey: ['performance-analytics', currentWorkspaceId], queryFn: () => api.get<AnalyticsMetric[]>(`/workspaces/${currentWorkspaceId}/performance/analytics?limit=100`), enabled: Boolean(currentWorkspaceId) });
  if (summary.isLoading || search.isLoading || analytics.isLoading) return <PageLoading rows={7} />;
  if (summary.isError || search.isError || analytics.isError) return <PageError error={summary.error || search.error || analytics.error} retry={() => { summary.refetch(); search.refetch(); analytics.refetch(); }} />;
  const totalClicks = search.data?.reduce((sum, row) => sum + Number(row.clicks || 0), 0) ?? summary.data?.search?.clicks ?? 0;
  const totalImpressions = search.data?.reduce((sum, row) => sum + Number(row.impressions || 0), 0) ?? summary.data?.search?.impressions ?? 0;
  const averageCtr = search.data?.length ? search.data.reduce((sum, row) => sum + Number(row.ctr || 0), 0) / search.data.length : summary.data?.search?.ctr ?? 0;
  const averagePosition = search.data?.length ? search.data.reduce((sum, row) => sum + Number(row.position || 0), 0) / search.data.length : summary.data?.search?.averagePosition ?? 0;
  const users = Number(summary.data?.analytics?.activeUsers ?? summary.data?.analytics?.users ?? 0);
  return <>
    <PageHeader eyebrow="Performance intelligence" title="Analytics" description="Search visibility and on-site behavior combined into one evidence layer for SEO decisions." actions={<Button variant="secondary" onClick={() => { summary.refetch(); search.refetch(); analytics.refetch(); }}><RefreshCw size={15} /> Refresh data</Button>} />
    <div className="grid grid-4"><MetricCard label="Organic clicks" value={formatNumber(totalClicks)} hint="selected dataset" icon={<MousePointerClick size={17} />} /><MetricCard label="Impressions" value={formatNumber(totalImpressions)} hint="Google search visibility" icon={<Eye size={17} />} /><MetricCard label="Average CTR" value={formatPercent(averageCtr)} hint="query and page average" icon={<TrendingUp size={17} />} /><MetricCard label="Active users" value={formatNumber(users)} hint="connected analytics" icon={<Users size={17} />} /></div>
    <Card className="section-gap"><CardHeader title="Performance trend" description="A lightweight view designed to remain useful on desktop, tablet and mobile." action={<SegmentedControl label="Analytics view" value={mode} onChange={setMode} options={[{ value: 'search', label: 'Search' }, { value: 'traffic', label: 'Traffic' }]} />} /><div className="analytics-chart"><div className="chart-summary"><div><span>{mode === 'search' ? 'Clicks' : 'Users'}</span><strong>{formatNumber(mode === 'search' ? totalClicks : users)}</strong></div><div><span>{mode === 'search' ? 'Average position' : 'Sessions'}</span><strong>{mode === 'search' ? averagePosition.toFixed(1) : formatNumber(Number(summary.data?.analytics?.sessions ?? 0))}</strong></div></div><Sparkline values={(mode === 'search' ? search.data?.slice(0, 30).reverse().map((row) => row.clicks) : analytics.data?.slice(0, 30).reverse().map((row) => Number(row.metrics?.activeUsers ?? row.metrics?.users ?? 0))) ?? [0, 0]} height={190} /></div></Card>
    <Card className="section-gap"><CardHeader title={mode === 'search' ? 'Search performance records' : 'Analytics records'} description={mode === 'search' ? 'Queries and pages imported from Search Console.' : 'Metrics imported from the configured GA4 property.'} />{mode === 'search' ? search.data?.length ? <Table><thead><tr><th>Query or page</th><th>Clicks</th><th>Impressions</th><th>CTR</th><th>Position</th><th>Date</th></tr></thead><tbody>{search.data.slice(0, 40).map((row) => { const query = String(row.dimensions?.query ?? ''); const page = String(row.dimensions?.page ?? ''); return <tr key={row.id}><td><span className="table-title">{query || page || 'Aggregated record'}</span>{query && page ? <span className="table-subtitle">{page}</span> : null}</td><td>{formatNumber(row.clicks)}</td><td>{formatNumber(row.impressions)}</td><td>{formatPercent(row.ctr)}</td><td><Badge tone={row.position <= 10 ? 'positive' : row.position <= 20 ? 'warning' : 'neutral'}>{row.position.toFixed(1)}</Badge></td><td>{formatDate(row.date)}</td></tr>; })}</tbody></Table> : <EmptyState title="No Search Console data" description="Connect Google Search Console and run a synchronization job." /> : analytics.data?.length ? <Table><thead><tr><th>Date</th><th>Dimensions</th><th>Metrics</th></tr></thead><tbody>{analytics.data.slice(0, 40).map((row) => <tr key={row.id}><td>{formatDate(row.date)}</td><td><code>{JSON.stringify(row.dimensions ?? {})}</code></td><td><code>{JSON.stringify(row.metrics ?? {})}</code></td></tr>)}</tbody></Table> : <EmptyState title="No analytics data" description="Connect a Google Analytics property and synchronize its reports." />}</Card>
  </>;
}
