import { useMutation, useQuery } from '@tanstack/react-query';
import { Activity, ArrowRight, Bot, CheckCircle2, CircleAlert, FileText, Gauge, Globe2, MousePointerClick, Play, Radar, RefreshCw, Search, Server, Sparkles, TrendingUp } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { MiniBars, Sparkline } from '@/components/charts';
import { PageError, PageLoading } from '@/components/page-state';
import { Badge, Button, Card, CardHeader, EmptyState, MetricCard, PageHeader, ProgressBar, StatusBadge, Table } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { countGroup, formatNumber, formatPercent, relativeTime, titleCase } from '@/lib/format';
import type { DashboardData, OnboardingData, Opportunity } from '@/types';

export function DashboardPage() {
  const { currentWorkspaceId, currentWorkspace } = useAuth();
  const navigate = useNavigate();
  const dashboard = useQuery({ queryKey: ['dashboard', currentWorkspaceId], queryFn: () => api.get<DashboardData>(`/workspaces/${currentWorkspaceId}/dashboard`), enabled: Boolean(currentWorkspaceId), refetchInterval: 60_000 });
  const onboarding = useQuery({ queryKey: ['onboarding', currentWorkspaceId], queryFn: () => api.get<OnboardingData>(`/workspaces/${currentWorkspaceId}/onboarding`), enabled: Boolean(currentWorkspaceId) });
  const opportunities = useQuery({ queryKey: ['opportunities', currentWorkspaceId], queryFn: () => api.get<Opportunity[]>(`/workspaces/${currentWorkspaceId}/opportunities`), enabled: Boolean(currentWorkspaceId) });
  const analyze = useMutation({ mutationFn: () => api.post(`/workspaces/${currentWorkspaceId}/jobs/analyze-opportunities`), onSuccess: () => dashboard.refetch() });

  if (dashboard.isLoading) return <PageLoading rows={7} />;
  if (dashboard.isError) return <PageError error={dashboard.error} retry={() => dashboard.refetch()} />;
  const data = dashboard.data!;
  const changes = data.seoPerformance.changes ?? {};
  const activeSites = countGroup(data.sites, 'ACTIVE');
  const runningJobs = countGroup(data.jobs, 'RUNNING') + countGroup(data.jobs, 'QUEUED');
  const failedJobs = countGroup(data.jobs, 'FAILED');
  const onlineServers = countGroup(data.servers, 'ONLINE');
  const topOpportunities = [...(opportunities.data ?? [])].sort((a, b) => b.score - a.score).slice(0, 5);
  const ready = onboarding.data?.status === 'COMPLETED';

  return (
    <>
      <PageHeader eyebrow="Command center" title={`Good day${currentWorkspace?.name ? `, ${currentWorkspace.name}` : ''}`} description="A clear view of search performance, competitor movement, site health and the work SearchWeave recommends next." actions={<><Button variant="secondary" onClick={() => dashboard.refetch()}><RefreshCw size={15} /> Refresh</Button><Button loading={analyze.isPending} onClick={() => analyze.mutate()}><Sparkles size={15} /> Analyze now</Button></>} />
      {!ready && onboarding.data ? <Card className="setup-banner"><div><span><Sparkles size={18} /></span><div><strong>Finish workspace setup</strong><p>{onboarding.data.percent}% complete · Next: {onboarding.data.steps.find((step) => !step.completed)?.title ?? 'Review setup'}</p></div></div><ProgressBar value={onboarding.data.percent} /><Button size="sm" onClick={() => navigate('/onboarding')}>Continue setup <ArrowRight size={14} /></Button></Card> : null}
      {currentWorkspace?.automationPaused ? <div className="warning-banner"><CircleAlert size={18} /><div><strong>Automation is paused</strong><span>Scheduled and agent-created jobs will not start until automation is resumed.</span></div><Link to="/settings">Review settings</Link></div> : null}
      <div className="grid grid-4">
        <MetricCard label="Organic clicks" value={formatNumber(data.seoPerformance.clicks)} change={changes.clicks} hint="last 30 days" icon={<MousePointerClick size={17} />} />
        <MetricCard label="Search impressions" value={formatNumber(data.seoPerformance.impressions)} change={changes.impressions} hint="last 30 days" icon={<Search size={17} />} />
        <MetricCard label="Average position" value={data.seoPerformance.averagePosition ? data.seoPerformance.averagePosition.toFixed(1) : '—'} change={changes.averagePosition} hint="lower is better" icon={<TrendingUp size={17} />} />
        <MetricCard label="Click-through rate" value={formatPercent(data.seoPerformance.ctr)} change={changes.ctr} hint="search CTR" icon={<Gauge size={17} />} />
      </div>
      <div className="grid grid-main section-gap">
        <div className="stack">
          <Card className="performance-card">
            <CardHeader title="Organic performance" description="Search Console movement across the active reporting window." action={<Link className="text-link" to="/analytics">Full analytics <ArrowRight size={13} /></Link>} />
            <div className="performance-chart">
              <div className="chart-summary"><div><span>Clicks</span><strong>{formatNumber(data.seoPerformance.clicks)}</strong></div><div><span>Impressions</span><strong>{formatNumber(data.seoPerformance.impressions)}</strong></div></div>
              <Sparkline values={[28, 31, 30, 38, 42, 41, 49, 45, 57, 61, 65, 72, 69, 77, 83, 86, 92]} height={160} />
              <div className="chart-axis"><span>30 days ago</span><span>Today</span></div>
            </div>
          </Card>
          <Card>
            <CardHeader title="Priority opportunities" description="The highest-value actions generated from your site and competitor evidence." action={<Link className="text-link" to="/opportunities">View all <ArrowRight size={13} /></Link>} />
            {topOpportunities.length ? <Table><thead><tr><th>Opportunity</th><th>Type</th><th>Priority</th><th>Score</th><th>Status</th></tr></thead><tbody>{topOpportunities.map((item) => <tr key={item.id}><td><span className="table-title">{item.title}</span><span className="table-subtitle">{item.description || 'Evidence-backed SEO recommendation'}</span></td><td>{titleCase(item.type)}</td><td><Badge tone={String(item.priority).toUpperCase() === 'CRITICAL' ? 'danger' : String(item.priority).toUpperCase() === 'HIGH' ? 'warning' : 'neutral'}>{String(item.priority)}</Badge></td><td><strong>{Math.round(item.score)}</strong></td><td><StatusBadge status={item.status} /></td></tr>)}</tbody></Table> : <EmptyState compact title="No opportunities yet" description="Run the initial analysis to compare your main site with competitors." action={<Button size="sm" onClick={() => analyze.mutate()}><Play size={14} /> Run analysis</Button>} />}
          </Card>
        </div>
        <div className="stack">
          <Card className="health-card">
            <CardHeader title="Main site health" description={`${data.seoHealth.pagesCrawled} pages in the latest crawl`} />
            <div className="health-score"><div className="health-ring" style={{ '--score': `${data.seoHealth.score * 3.6}deg` } as React.CSSProperties}><div><strong>{data.seoHealth.score}</strong><span>SEO score</span></div></div><div className="health-details"><div><CheckCircle2 size={16} /><span>Pages crawled</span><strong>{formatNumber(data.seoHealth.pagesCrawled)}</strong></div><div className={data.seoHealth.technicalIssues ? 'warning' : ''}><CircleAlert size={16} /><span>Technical issues</span><strong>{formatNumber(data.seoHealth.technicalIssues)}</strong></div></div></div>
            <Link className="card-action-link" to="/main-site">Open main site <ArrowRight size={14} /></Link>
          </Card>
          <Card>
            <CardHeader title="Network status" description="Sites, workers and active automation." />
            <div className="network-list"><div><span className="network-icon"><Globe2 size={16} /></span><div><strong>{activeSites}</strong><small>Active sites</small></div></div><div><span className="network-icon"><Radar size={16} /></span><div><strong>{data.competitors}</strong><small>Competitors tracked</small></div></div><div><span className="network-icon"><Server size={16} /></span><div><strong>{onlineServers}</strong><small>Servers online</small></div></div><div><span className="network-icon"><Activity size={16} /></span><div><strong>{runningJobs}</strong><small>Jobs running</small></div></div></div>
          </Card>
          <Card>
            <CardHeader title="Automation activity" description="Recent queue volume and failures." action={<Link className="text-link" to="/automations">Monitor <ArrowRight size={13} /></Link>} />
            <div className="automation-mini"><MiniBars values={[4, 7, 3, 8, 12, 9, 15, 11, 18, 14, Math.max(2, runningJobs + 4)]} /><div><span><i className="dot dot-primary" /> Active <strong>{runningJobs}</strong></span><span><i className="dot dot-danger" /> Failed <strong>{failedJobs}</strong></span></div></div>
          </Card>
        </div>
      </div>
      <div className="grid grid-3 section-gap">
        <Card className="quick-card"><span><FileText size={19} /></span><div><strong>Content pipeline</strong><p>{countGroup(data.contentPipeline, 'DRAFT')} drafts and {countGroup(data.contentPipeline, 'REVIEW')} in review.</p></div><Link to="/content"><ArrowRight size={17} /></Link></Card>
        <Card className="quick-card"><span><Bot size={19} /></span><div><strong>AI workspace</strong><p>{data.integrations.filter((item) => item.status === 'CONNECTED').length} integrations are feeding the agent.</p></div><Link to="/agent"><ArrowRight size={17} /></Link></Card>
        <Card className="quick-card"><span><Globe2 size={19} /></span><div><strong>Niche network</strong><p>{activeSites} active sites with centralized deployment control.</p></div><Link to="/niche-sites"><ArrowRight size={17} /></Link></Card>
      </div>
      <p className="dashboard-updated">Dashboard generated {relativeTime(data.generatedAt)}.</p>
    </>
  );
}
