import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Circle, Cpu, ExternalLink, Globe2, Play, Radar, Server, Settings2, Sparkles } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Logo } from '@/components/logo';
import { Button, Card, Field, Input, ProgressBar, Select, StatusBadge } from '@/components/ui';
import { PageError, PageLoading } from '@/components/page-state';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Competitor, OnboardingData, Site, Workspace } from '@/types';

const stepIcons: Record<string, typeof Circle> = {
  welcome: Sparkles,
  system: Cpu,
  'main-site': Globe2,
  strapi: Settings2,
  ai: Sparkles,
  competitors: Radar,
  'search-data': ExternalLink,
  cloudflare: Globe2,
  servers: Server,
  automation: Settings2,
  'first-analysis': Play,
  complete: Check,
};

export function OnboardingPage() {
  const { currentWorkspaceId, currentWorkspace, refresh } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeStep, setActiveStep] = useState<string>();
  const [siteForm, setSiteForm] = useState({ name: '', url: '', hostname: '', language: 'en', country: '' });
  const [competitorForm, setCompetitorForm] = useState({ name: '', domain: '', kind: 'SEARCH', language: 'en', country: '' });
  const [autonomyMode, setAutonomyMode] = useState<Workspace['autonomyMode']>(currentWorkspace?.autonomyMode ?? 'APPROVAL_REQUIRED');

  const onboarding = useQuery({
    queryKey: ['onboarding', currentWorkspaceId],
    queryFn: () => api.get<OnboardingData>(`/workspaces/${currentWorkspaceId}/onboarding`),
    enabled: Boolean(currentWorkspaceId),
  });
  const sites = useQuery({
    queryKey: ['sites', currentWorkspaceId],
    queryFn: () => api.get<Site[]>(`/workspaces/${currentWorkspaceId}/sites`),
    enabled: Boolean(currentWorkspaceId),
  });
  const competitors = useQuery({
    queryKey: ['competitors', currentWorkspaceId],
    queryFn: () => api.get<Competitor[]>(`/workspaces/${currentWorkspaceId}/competitors`),
    enabled: Boolean(currentWorkspaceId),
  });

  const refreshOnboarding = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['onboarding', currentWorkspaceId] }),
      queryClient.invalidateQueries({ queryKey: ['sites', currentWorkspaceId] }),
      queryClient.invalidateQueries({ queryKey: ['competitors', currentWorkspaceId] }),
    ]);
  };

  const start = useMutation({
    mutationFn: () => api.post(`/workspaces/${currentWorkspaceId}/onboarding/start`, { goal: 'Improve organic performance', preferredAiMode: 'local', enableAutomation: true, requireApprovalForPublishing: true }),
    onSuccess: refreshOnboarding,
  });
  const discover = useMutation({
    mutationFn: () => api.post(`/workspaces/${currentWorkspaceId}/onboarding/discover`),
    onSuccess: refreshOnboarding,
  });
  const markStep = useMutation({
    mutationFn: ({ step, completed = true }: { step: string; completed?: boolean }) => api.post(`/workspaces/${currentWorkspaceId}/onboarding/steps`, { step, completed, data: {} }),
    onSuccess: refreshOnboarding,
  });
  const createSite = useMutation({
    mutationFn: () => api.post<Site>(`/workspaces/${currentWorkspaceId}/sites`, { ...siteForm, hostname: siteForm.hostname || new URL(siteForm.url).hostname, type: 'MAIN', isPrimary: true }),
    onSuccess: async () => { setSiteForm({ name: '', url: '', hostname: '', language: 'en', country: '' }); await refreshOnboarding(); },
  });
  const createCompetitor = useMutation({
    mutationFn: () => api.post<Competitor>(`/workspaces/${currentWorkspaceId}/competitors`, competitorForm),
    onSuccess: async () => { setCompetitorForm({ name: '', domain: '', kind: 'SEARCH', language: 'en', country: '' }); await refreshOnboarding(); },
  });
  const updateAutomation = useMutation({
    mutationFn: () => api.patch(`/workspaces/${currentWorkspaceId}`, { autonomyMode, automationPaused: false }),
    onSuccess: async () => { await markStep.mutateAsync({ step: 'automation' }); await refresh(); },
  });
  const runAnalysis = useMutation({
    mutationFn: () => api.post(`/workspaces/${currentWorkspaceId}/onboarding/initial-analysis`, { mainSiteMaxPages: 100, competitorMaxPages: 50, competitorLimit: 10 }),
    onSuccess: () => markStep.mutate({ step: 'first-analysis' }),
  });
  const complete = useMutation({
    mutationFn: () => api.post(`/workspaces/${currentWorkspaceId}/onboarding/complete`),
    onSuccess: () => navigate('/'),
  });

  const data = onboarding.data;
  const chosen = activeStep ?? data?.recommendedNextStep ?? data?.steps[0]?.id;
  const active = useMemo(() => data?.steps.find((step) => step.id === chosen), [chosen, data]);

  if (!currentWorkspaceId) return <Navigate to="/login" replace />;
  if (onboarding.isLoading) return <div className="center-screen"><PageLoading /></div>;
  if (onboarding.isError) return <div className="center-screen"><PageError error={onboarding.error} retry={() => onboarding.refetch()} /></div>;

  const submitSite = (event: FormEvent) => { event.preventDefault(); createSite.mutate(); };
  const submitCompetitor = (event: FormEvent) => { event.preventDefault(); createCompetitor.mutate(); };
  const primarySite = sites.data?.find((site) => site.isPrimary || site.type === 'MAIN');

  const renderStep = () => {
    if (!active) return null;
    if (active.id === 'welcome') return <div className="onboarding-step-content"><span className="onboarding-hero-icon"><Sparkles size={27} /></span><h2>Welcome to SearchWeave OS</h2><p>The system will connect your primary site, compare competitors, configure AI and integrations, then build your first prioritized SEO plan. You can return to this guide at any time.</p><div className="onboarding-principles"><div><strong>Observe</strong><span>Collect site, competitor and search data.</span></div><div><strong>Decide</strong><span>Prioritize evidence-backed opportunities.</span></div><div><strong>Execute</strong><span>Automate safely under your workspace policy.</span></div></div><Button onClick={() => { start.mutate(); markStep.mutate({ step: 'welcome' }); }} loading={start.isPending}>Begin setup <ArrowRight size={16} /></Button></div>;
    if (active.id === 'system') return <div className="onboarding-step-content"><span className="onboarding-hero-icon"><Cpu size={27} /></span><h2>Check the installation</h2><p>SearchWeave will verify its database, templates, AI runtime and registered workers before SEO automation begins.</p><div className="system-check-grid"><div><span>Database</span><StatusBadge status={data?.live.database ? 'HEALTHY' : 'ERROR'} /></div><div><span>Templates</span><strong>{String(data?.live.templates ?? 0)}</strong></div><div><span>AI configured</span><StatusBadge status={data?.live.aiConfigured ? 'CONNECTED' : 'PENDING'} /></div><div><span>Online servers</span><strong>{String(data?.live.onlineServers ?? 0)}</strong></div></div><Button loading={discover.isPending} onClick={() => discover.mutate()}>Run system discovery</Button></div>;
    if (active.id === 'main-site') return <form className="onboarding-step-content" onSubmit={submitSite}><span className="onboarding-hero-icon"><Globe2 size={27} /></span><h2>Connect the main website</h2><p>This is the website SearchWeave will improve and compare against competitors.</p>{primarySite ? <div className="connected-summary"><Globe2 size={20} /><div><strong>{primarySite.name}</strong><span>{primarySite.url}</span></div><StatusBadge status={primarySite.status} /></div> : <><Field label="Site name" required><Input value={siteForm.name} onChange={(event) => setSiteForm({ ...siteForm, name: event.target.value })} placeholder="Main website" required /></Field><Field label="Public website URL" required><Input type="url" value={siteForm.url} onChange={(event) => setSiteForm({ ...siteForm, url: event.target.value, hostname: (() => { try { return new URL(event.target.value).hostname; } catch { return siteForm.hostname; } })() })} placeholder="https://example.com" required /></Field><div className="form-grid"><Field label="Language"><Input value={siteForm.language} onChange={(event) => setSiteForm({ ...siteForm, language: event.target.value })} /></Field><Field label="Country"><Input value={siteForm.country} onChange={(event) => setSiteForm({ ...siteForm, country: event.target.value })} placeholder="LK" /></Field></div><Button type="submit" loading={createSite.isPending}>Register main site</Button></>}</form>;
    if (active.id === 'strapi') return <div className="onboarding-step-content"><span className="onboarding-hero-icon"><Settings2 size={27} /></span><h2>Connect the Strapi blog</h2><p>Use the Main Site screen to map your Strapi URL, API token, content type, fields and publishing behavior.</p><div className="connected-summary"><Settings2 size={20} /><div><strong>{primarySite?.cmsConnection?.status === 'CONNECTED' ? 'Strapi connected' : 'Connection required'}</strong><span>{primarySite?.cmsConnection?.baseUrl || 'No CMS endpoint configured yet'}</span></div><StatusBadge status={primarySite?.cmsConnection?.status || 'PENDING'} /></div><Button onClick={() => navigate('/main-site')}>Open Main Site setup <ArrowRight size={16} /></Button></div>;
    if (active.id === 'ai') return <div className="onboarding-step-content"><span className="onboarding-hero-icon"><Sparkles size={27} /></span><h2>Configure the AI runtime</h2><p>The bundled local model can be used without a paid API. External OpenAI-compatible providers remain optional.</p><div className="system-check-grid"><div><span>Local endpoint</span><strong>{String(data?.live.internalAiEndpoint || 'Not configured')}</strong></div><div><span>Provider records</span><strong>{String(data?.live.aiProviderRecords ?? 0)}</strong></div></div><Button onClick={() => navigate('/settings?tab=ai')}>Open AI settings <ArrowRight size={16} /></Button></div>;
    if (active.id === 'competitors') return <form className="onboarding-step-content" onSubmit={submitCompetitor}><span className="onboarding-hero-icon"><Radar size={27} /></span><h2>Add the first competitor</h2><p>Add a direct business competitor or a domain competing for the same search topics.</p>{competitors.data?.length ? <div className="connected-summary"><Radar size={20} /><div><strong>{competitors.data.length} competitor{competitors.data.length === 1 ? '' : 's'} registered</strong><span>{competitors.data.slice(0, 3).map((item) => item.domain).join(', ')}</span></div><StatusBadge status="ACTIVE" /></div> : <><Field label="Competitor name" required><Input value={competitorForm.name} onChange={(event) => setCompetitorForm({ ...competitorForm, name: event.target.value })} required /></Field><Field label="Domain" required><Input value={competitorForm.domain} onChange={(event) => setCompetitorForm({ ...competitorForm, domain: event.target.value.replace(/^https?:\/\//, '').replace(/\/$/, '') })} placeholder="competitor.com" required /></Field><div className="form-grid"><Field label="Type"><Select value={competitorForm.kind} onChange={(event) => setCompetitorForm({ ...competitorForm, kind: event.target.value })}><option value="SEARCH">Search competitor</option><option value="DIRECT">Direct competitor</option><option value="CONTENT">Content publisher</option></Select></Field><Field label="Language"><Input value={competitorForm.language} onChange={(event) => setCompetitorForm({ ...competitorForm, language: event.target.value })} /></Field></div><Button type="submit" loading={createCompetitor.isPending}>Add competitor</Button></>}</form>;
    if (['search-data', 'cloudflare', 'servers'].includes(active.id)) return <div className="onboarding-step-content"><span className="onboarding-hero-icon">{active.id === 'servers' ? <Server size={27} /> : <ExternalLink size={27} />}</span><h2>{active.title}</h2><p>{active.description}</p><p className="muted-copy">This step is recommended but not required for the first dashboard. It can be configured later without losing progress.</p><div className="onboarding-action-row"><Button onClick={() => navigate(active.id === 'servers' ? '/infrastructure' : '/integrations')}>Open configuration</Button><Button variant="secondary" onClick={() => markStep.mutate({ step: active.id })}>Complete later</Button></div></div>;
    if (active.id === 'automation') return <div className="onboarding-step-content"><span className="onboarding-hero-icon"><Settings2 size={27} /></span><h2>Choose the automation policy</h2><p>Approval Required is the recommended starting mode. SearchWeave can prepare everything while you approve publishing, deployment and DNS changes.</p><div className="autonomy-options">{(['ADVISORY', 'APPROVAL_REQUIRED', 'CONTROLLED', 'AUTONOMOUS'] as Workspace['autonomyMode'][]).map((mode) => <button type="button" className={autonomyMode === mode ? 'selected' : ''} onClick={() => setAutonomyMode(mode)} key={mode}><strong>{mode.replaceAll('_', ' ')}</strong><span>{mode === 'ADVISORY' ? 'Recommendations only.' : mode === 'APPROVAL_REQUIRED' ? 'Prepare actions and wait for approval.' : mode === 'CONTROLLED' ? 'Run low-risk tasks automatically.' : 'Run permitted actions without interruption.'}</span></button>)}</div><Button loading={updateAutomation.isPending} onClick={() => updateAutomation.mutate()}>Save automation policy</Button></div>;
    if (active.id === 'first-analysis') return <div className="onboarding-step-content"><span className="onboarding-hero-icon"><Play size={27} /></span><h2>Run the first analysis</h2><p>SearchWeave will synchronize Strapi, crawl the main site and competitors, discover opportunities, and index the workspace into semantic memory.</p><div className="analysis-pipeline"><span>Main site sync</span><ArrowRight size={14} /><span>Competitor crawl</span><ArrowRight size={14} /><span>Opportunity scoring</span><ArrowRight size={14} /><span>AI memory</span></div><Button loading={runAnalysis.isPending} onClick={() => runAnalysis.mutate()}>Start first analysis <Play size={15} /></Button></div>;
    return <div className="onboarding-step-content"><span className="onboarding-hero-icon"><Check size={27} /></span><h2>Your workspace is ready</h2><p>Open the command center to review your site health, competitor activity, content pipeline and automation status.</p><ProgressBar value={data?.percent ?? 0} label="Setup completion" /><Button size="lg" disabled={!data?.requiredComplete} loading={complete.isPending} onClick={() => complete.mutate()}>Open dashboard <ArrowRight size={16} /></Button>{!data?.requiredComplete ? <p className="muted-copy">Complete the remaining required steps before finishing onboarding.</p> : null}</div>;
  };

  return (
    <div className="onboarding-layout">
      <aside className="onboarding-sidebar">
        <Logo />
        <div className="onboarding-progress"><span>Workspace setup</span><strong>{data?.percent ?? 0}%</strong><ProgressBar value={data?.percent ?? 0} /></div>
        <nav>{data?.steps.map((step) => { const Icon = stepIcons[step.id] ?? Circle; return <button type="button" className={`${active?.id === step.id ? 'active' : ''} ${step.completed ? 'completed' : ''}`} onClick={() => setActiveStep(step.id)} key={step.id}><span>{step.completed ? <Check size={14} /> : <Icon size={14} />}</span><div><strong>{step.title}</strong><small>{step.required ? 'Required' : 'Optional'}</small></div></button>; })}</nav>
        <button className="onboarding-exit" type="button" onClick={() => navigate('/')}><ArrowLeft size={15} /> Exit setup</button>
      </aside>
      <main className="onboarding-main"><Card className="onboarding-card">{renderStep()}</Card></main>
    </div>
  );
}
