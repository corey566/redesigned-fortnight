import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Boxes, Globe2, Network, Plus, Rocket, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Modal } from '@/components/modal';
import { PageError, PageLoading } from '@/components/page-state';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, MetricCard, PageHeader, Select, StatusBadge, Table, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, formatNumber } from '@/lib/format';
import type { Site } from '@/types';

type Domain = { id: string; hostname: string; status: string; provider?: string | null; registrar?: string | null; expiresAt?: string | null; createdAt: string };
type DomainPlan = {
  id: string;
  topic: string;
  mode: 'root' | 'subdomain' | string;
  parentDomain?: string | null;
  proposedHostname: string;
  alternatives?: string[];
  status: string;
  confidence: number;
  rationale?: { summary?: string; audience?: string | null; contentPillars?: string[]; risks?: string[]; alternativeOnMainSite?: string | null } | null;
  createdAt: string;
};
type ServerRecord = { id: string; name: string; hostname: string; status: string };
type SiteTemplate = { id: string; name: string; slug: string; category: string; version: string; description: string };

export function NicheSitesPage() {
  const { currentWorkspaceId } = useAuth();
  const queryClient = useQueryClient();
  const [domainOpen, setDomainOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [launchPlan, setLaunchPlan] = useState<DomainPlan>();
  const [domain, setDomain] = useState({ hostname: '', provider: 'cloudflare', registrar: '' });
  const [plan, setPlan] = useState({ topic: '', audience: '', parentDomain: '', deploymentType: 'subdomain' });
  const [launch, setLaunch] = useState({ serverId: '', templateId: '', provisionProxy: true, brandingInstructions: '' });

  const sites = useQuery({ queryKey: ['sites', currentWorkspaceId], queryFn: () => api.get<Site[]>(`/workspaces/${currentWorkspaceId}/sites`), enabled: Boolean(currentWorkspaceId) });
  const domains = useQuery({ queryKey: ['domains', currentWorkspaceId], queryFn: () => api.get<Domain[]>(`/workspaces/${currentWorkspaceId}/domains`), enabled: Boolean(currentWorkspaceId) });
  const plans = useQuery({ queryKey: ['domain-plans', currentWorkspaceId], queryFn: () => api.get<DomainPlan[]>(`/workspaces/${currentWorkspaceId}/domains/plans`), enabled: Boolean(currentWorkspaceId) });
  const servers = useQuery({ queryKey: ['servers', currentWorkspaceId], queryFn: () => api.get<ServerRecord[]>(`/workspaces/${currentWorkspaceId}/servers`), enabled: Boolean(currentWorkspaceId) });
  const templates = useQuery({ queryKey: ['site-templates', currentWorkspaceId], queryFn: () => api.get<SiteTemplate[]>(`/workspaces/${currentWorkspaceId}/deployments/templates`), enabled: Boolean(currentWorkspaceId) });

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['domains', currentWorkspaceId] }),
      queryClient.invalidateQueries({ queryKey: ['domain-plans', currentWorkspaceId] }),
      queryClient.invalidateQueries({ queryKey: ['sites', currentWorkspaceId] }),
      queryClient.invalidateQueries({ queryKey: ['deployments', currentWorkspaceId] }),
    ]);
  };
  const addDomain = useMutation({ mutationFn: () => api.post(`/workspaces/${currentWorkspaceId}/domains`, domain), onSuccess: async () => { setDomainOpen(false); setDomain({ hostname: '', provider: 'cloudflare', registrar: '' }); await invalidate(); } });
  const createPlan = useMutation({ mutationFn: () => api.post(`/workspaces/${currentWorkspaceId}/domains/plans`, { ...plan, parentDomain: plan.parentDomain || undefined }), onSuccess: async () => { setPlanOpen(false); setPlan({ topic: '', audience: '', parentDomain: '', deploymentType: 'subdomain' }); await invalidate(); } });
  const approve = useMutation({ mutationFn: (item: DomainPlan) => api.post(`/workspaces/${currentWorkspaceId}/domains/plans/${item.id}/approve`, { hostname: item.proposedHostname }), onSuccess: invalidate });
  const launchSite = useMutation({
    mutationFn: () => api.post(`/workspaces/${currentWorkspaceId}/deployments/launch-plan`, {
      planId: launchPlan?.id,
      serverId: launch.serverId,
      templateId: launch.templateId || undefined,
      provisionProxy: launch.provisionProxy,
      brandingInstructions: launch.brandingInstructions || undefined,
    }),
    onSuccess: async () => { setLaunchPlan(undefined); setLaunch({ serverId: '', templateId: '', provisionProxy: true, brandingInstructions: '' }); await invalidate(); },
  });

  if (sites.isLoading || domains.isLoading || plans.isLoading || servers.isLoading || templates.isLoading) return <PageLoading rows={7} />;
  if (sites.isError || domains.isError || plans.isError || servers.isError || templates.isError) return <PageError error={sites.error || domains.error || plans.error || servers.error || templates.error} retry={() => { sites.refetch(); domains.refetch(); plans.refetch(); servers.refetch(); templates.refetch(); }} />;

  const nicheSites = sites.data?.filter((site) => !site.isPrimary && site.type !== 'MAIN') ?? [];
  const active = nicheSites.filter((site) => site.status === 'ACTIVE').length;
  const reservedDomains = domains.data?.filter((item) => ['RESERVED', 'AVAILABLE'].includes(item.status)).length ?? 0;
  const onlineServers = servers.data?.filter((item) => item.status === 'ONLINE') ?? [];
  const mutationError = addDomain.error || createPlan.error || approve.error || launchSite.error;

  return <>
    <PageHeader eyebrow="Supporting publications" title="Niche sites" description="Plan, brand and deploy independently useful topic sites on supplied domains or meaningful subdomains." actions={<><Button variant="secondary" onClick={() => setDomainOpen(true)}><Plus size={15} /> Add domain</Button><Button onClick={() => setPlanOpen(true)}><Sparkles size={15} /> Plan a site</Button></>} />
    {mutationError ? <p className="form-banner form-banner-error" role="alert">{mutationError instanceof Error ? mutationError.message : 'The site operation failed.'}</p> : null}
    <div className="grid grid-4"><MetricCard label="Network sites" value={formatNumber(nicheSites.length)} hint={`${active} active`} icon={<Network size={17} />} /><MetricCard label="Domain inventory" value={formatNumber(domains.data?.length ?? 0)} hint={`${reservedDomains} available or reserved`} icon={<Globe2 size={17} />} /><MetricCard label="Site plans" value={formatNumber(plans.data?.length ?? 0)} hint="AI recommendations" icon={<Sparkles size={17} />} /><MetricCard label="Templates" value={formatNumber(templates.data?.length ?? 0)} hint="deployable foundations" icon={<Boxes size={17} />} /></div>
    <div className="grid grid-main section-gap"><Card><CardHeader title="Site network" description="Root-domain and subdomain publications managed by this workspace." />{nicheSites.length ? <Table><thead><tr><th>Site</th><th>Type</th><th>Topic</th><th>Status</th><th>Language</th></tr></thead><tbody>{nicheSites.map((site) => <tr key={site.id}><td><span className="table-title">{site.name}</span><span className="table-subtitle">{site.hostname}</span></td><td><Badge tone={site.type === 'NICHE_SUBDOMAIN' ? 'purple' : 'info'}>{site.type.replaceAll('_', ' ')}</Badge></td><td>{site.topic || 'General'}</td><td><StatusBadge status={site.status} /></td><td>{site.language?.toUpperCase() || 'EN'}</td></tr>)}</tbody></Table> : <EmptyState title="No supporting sites deployed" description="Ask SearchWeave to determine whether a separate publication is justified before deploying one." action={<Button onClick={() => setPlanOpen(true)}>Create site plan</Button>} />}</Card><div className="stack"><Card><CardHeader title="Deployment principle" description="A new site must serve a distinct audience—not exist only to create links." /><div className="decision-ladder"><div><span>1</span><p><strong>Main-site article</strong>Use the existing authority when the topic fits.</p></div><div><span>2</span><p><strong>Topic hub</strong>Build depth inside the primary domain.</p></div><div><span>3</span><p><strong>Subdomain</strong>Use when purpose and audience are distinct.</p></div><div><span>4</span><p><strong>Separate domain</strong>Only for a sustainable independent publication.</p></div></div></Card><Card className="launch-card"><span><Rocket size={22} /></span><h3>Deployment control</h3><p>Approved plans can be branded, mapped to a template and launched through a signed remote agent.</p><Button variant="secondary" onClick={() => window.location.assign('/infrastructure')}>Open deployments <ArrowRight size={14} /></Button></Card></div></div>
    <Card className="section-gap"><CardHeader title="Recommended site plans" description="AI recommendations based on main-site coverage, competitor gaps and independent audience value." />{plans.data?.length ? <Table><thead><tr><th>Topic</th><th>Recommendation</th><th>Hostname</th><th>Confidence</th><th>Status</th><th>Action</th></tr></thead><tbody>{plans.data.map((item) => <tr key={item.id}><td><span className="table-title">{item.topic}</span><span className="table-subtitle">{item.rationale?.audience || item.rationale?.summary || 'Audience analysis pending'}</span></td><td><Badge tone="purple">{item.mode.replaceAll('_', ' ')}</Badge></td><td><span className="table-title">{item.proposedHostname}</span><span className="table-subtitle">{item.rationale?.alternativeOnMainSite || 'Independent-site option'}</span></td><td>{Number.isFinite(item.confidence) ? `${Math.round(item.confidence)}%` : '—'}</td><td><StatusBadge status={item.status} /></td><td>{item.status === 'DRAFT' ? <Button size="sm" variant="secondary" loading={approve.isPending} onClick={() => approve.mutate(item)}>Approve</Button> : ['APPROVED', 'SITE_CREATED'].includes(item.status) ? <Button size="sm" disabled={!onlineServers.length} onClick={() => { setLaunchPlan(item); setLaunch((current) => ({ ...current, serverId: onlineServers[0]?.id ?? '', templateId: templates.data?.[0]?.id ?? '' })); }}><Rocket size={13} /> Launch</Button> : <Badge tone="neutral">{formatDate(item.createdAt)}</Badge>}</td></tr>)}</tbody></Table> : <EmptyState compact title="No site plans yet" description="Create a plan for a topic and let the decision engine determine the most appropriate location." />}</Card>

    <Modal open={domainOpen} onClose={() => setDomainOpen(false)} title="Add domain" description="Add a root or parent domain to the deployment inventory."><form onSubmit={(event: FormEvent) => { event.preventDefault(); addDomain.mutate(); }}><Field label="Hostname" required><Input required value={domain.hostname} onChange={(event) => setDomain({ ...domain, hostname: event.target.value.toLowerCase().replace(/^https?:\/\//, '').replace(/\/$/, '') })} placeholder="network.example.com" /></Field><div className="form-grid"><Field label="DNS provider"><Input value={domain.provider} onChange={(event) => setDomain({ ...domain, provider: event.target.value })} /></Field><Field label="Registrar"><Input value={domain.registrar} onChange={(event) => setDomain({ ...domain, registrar: event.target.value })} /></Field></div><div className="form-actions"><Button type="button" variant="secondary" onClick={() => setDomainOpen(false)}>Cancel</Button><Button type="submit" loading={addDomain.isPending}>Add domain</Button></div></form></Modal>
    <Modal open={planOpen} onClose={() => setPlanOpen(false)} title="Plan a supporting site" description="The AI may still recommend keeping the topic on the main website."><form onSubmit={(event: FormEvent) => { event.preventDefault(); createPlan.mutate(); }}><Field label="Topic" required><Input required value={plan.topic} onChange={(event) => setPlan({ ...plan, topic: event.target.value })} placeholder="Cricket education and equipment" /></Field><Field label="Target audience"><Input value={plan.audience} onChange={(event) => setPlan({ ...plan, audience: event.target.value })} placeholder="Beginner players in Sri Lanka" /></Field><div className="form-grid"><Field label="Preferred deployment"><Select value={plan.deploymentType} onChange={(event) => setPlan({ ...plan, deploymentType: event.target.value })}><option value="subdomain">Subdomain</option><option value="root">Separate root domain</option></Select></Field><Field label="Parent domain"><Input value={plan.parentDomain} onChange={(event) => setPlan({ ...plan, parentDomain: event.target.value })} placeholder="Required for subdomains" /></Field></div><div className="form-actions"><Button type="button" variant="secondary" onClick={() => setPlanOpen(false)}>Cancel</Button><Button type="submit" loading={createPlan.isPending}>Generate plan</Button></div></form></Modal>
    <Modal open={Boolean(launchPlan)} onClose={() => setLaunchPlan(undefined)} title={`Launch ${launchPlan?.proposedHostname ?? 'site'}`} description="SearchWeave will create the site, generate branding, provision the proxy and queue a signed deployment."><form onSubmit={(event: FormEvent) => { event.preventDefault(); launchSite.mutate(); }}><Field label="Target server" required><Select required value={launch.serverId} onChange={(event) => setLaunch({ ...launch, serverId: event.target.value })}><option value="">Select an online server</option>{onlineServers.map((server) => <option value={server.id} key={server.id}>{server.name} · {server.hostname}</option>)}</Select></Field><Field label="Site template"><Select value={launch.templateId} onChange={(event) => setLaunch({ ...launch, templateId: event.target.value })}><option value="">Use AI recommendation</option>{templates.data?.map((template) => <option value={template.id} key={template.id}>{template.name} · {template.category}</option>)}</Select></Field><Field label="Brand direction" hint="Optional guidance for the generated brand kit"><Textarea rows={4} value={launch.brandingInstructions} onChange={(event) => setLaunch({ ...launch, brandingInstructions: event.target.value })} placeholder="Calm, authoritative and accessible for beginners" /></Field><label className="toggle-row"><div><Rocket size={18} /><span><strong>Provision HTTPS reverse proxy</strong><small>Queues the shared Caddy proxy before deployment.</small></span></div><button type="button" className={launch.provisionProxy ? 'on' : ''} onClick={() => setLaunch({ ...launch, provisionProxy: !launch.provisionProxy })}><i /></button></label><div className="form-actions"><Button type="button" variant="secondary" onClick={() => setLaunchPlan(undefined)}>Cancel</Button><Button type="submit" disabled={!launch.serverId} loading={launchSite.isPending}>Launch site</Button></div></form></Modal>
  </>;
}
