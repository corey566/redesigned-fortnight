import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, CheckCircle2, Cloud, Database, ExternalLink, Globe2, KeyRound, Plug, RefreshCw, Search, Send, ServerCog } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Modal } from '@/components/modal';
import { PageError, PageLoading } from '@/components/page-state';
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, StatusBadge } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate } from '@/lib/format';
import type { Integration, Site } from '@/types';

type IntegrationDefinition = {
  type: string;
  name: string;
  description: string;
  icon: ReactNode;
  category: string;
  action: 'google' | 'cloudflare' | 'bing' | 'indexnow' | 'info';
};

type GoogleProperty = { siteUrl?: string; permissionLevel?: string };
type CloudflareZone = { id: string; name: string; status?: string };

const definitions: IntegrationDefinition[] = [
  { type: 'GOOGLE_SEARCH_CONSOLE', name: 'Google Search Console', description: 'Queries, clicks, impressions, indexing and sitemaps.', icon: <Search size={20} />, category: 'Search', action: 'google' },
  { type: 'GOOGLE_ANALYTICS', name: 'Google Analytics 4', description: 'Sessions, engagement, landing pages and conversions.', icon: <BarChart3 size={20} />, category: 'Analytics', action: 'google' },
  { type: 'CLOUDFLARE', name: 'Cloudflare', description: 'DNS, SSL, verification and deployment automation.', icon: <Cloud size={20} />, category: 'Infrastructure', action: 'cloudflare' },
  { type: 'BING_WEBMASTER', name: 'Bing Webmaster Tools', description: 'Search performance and site discovery data.', icon: <Globe2 size={20} />, category: 'Search', action: 'bing' },
  { type: 'INDEXNOW', name: 'IndexNow', description: 'Notify participating search engines about changed URLs.', icon: <Send size={20} />, category: 'Indexing', action: 'indexnow' },
  { type: 'STRAPI', name: 'Strapi', description: 'Content, media, drafts and publishing for connected sites.', icon: <Database size={20} />, category: 'CMS', action: 'info' },
  { type: 'PEXELS', name: 'Pexels', description: 'Licensed external image search and provenance.', icon: <ExternalLink size={20} />, category: 'Media', action: 'info' },
  { type: 'UNSPLASH', name: 'Unsplash', description: 'Licensed photography search and attribution.', icon: <ExternalLink size={20} />, category: 'Media', action: 'info' },
  { type: 'COMFYUI', name: 'ComfyUI', description: 'Local image generation workflows.', icon: <ServerCog size={20} />, category: 'AI', action: 'info' },
];

export function IntegrationsPage() {
  const { currentWorkspaceId } = useAuth();
  const queryClient = useQueryClient();
  const [active, setActive] = useState<IntegrationDefinition>();
  const [credential, setCredential] = useState('');
  const [extra, setExtra] = useState('');
  const [siteId, setSiteId] = useState('');
  const [propertyValue, setPropertyValue] = useState('');
  const [discovery, setDiscovery] = useState<string>('');
  const [reconnecting, setReconnecting] = useState(false);

  const integrations = useQuery({ queryKey: ['integrations', currentWorkspaceId], queryFn: () => api.get<Integration[]>(`/workspaces/${currentWorkspaceId}/integrations`), enabled: Boolean(currentWorkspaceId) });
  const sites = useQuery({ queryKey: ['sites', currentWorkspaceId], queryFn: () => api.get<Site[]>(`/workspaces/${currentWorkspaceId}/sites`), enabled: Boolean(currentWorkspaceId) });
  const primary = useMemo(() => sites.data?.find((site) => site.isPrimary || site.type === 'MAIN') ?? sites.data?.[0], [sites.data]);

  useEffect(() => { if (!siteId && primary?.id) setSiteId(primary.id); }, [primary?.id, siteId]);
  useEffect(() => {
    if (!active) return;
    setCredential('');
    setDiscovery('');
    setReconnecting(false);
    if (active.action === 'bing') setExtra(primary?.url ?? '');
    else setExtra('');
    if (active.type === 'GOOGLE_SEARCH_CONSOLE') setPropertyValue(primary?.url ?? '');
    else setPropertyValue('');
  }, [active, primary?.url]);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['integrations', currentWorkspaceId] }),
      queryClient.invalidateQueries({ queryKey: ['performance', currentWorkspaceId] }),
    ]);
  };

  const connect = useMutation({
    mutationFn: async () => {
      if (!active) return;
      if (active.action === 'google') {
        const result = await api.post<{ url: string }>(`/workspaces/${currentWorkspaceId}/integrations/google/authorize-url`, {
          services: active.type === 'GOOGLE_SEARCH_CONSOLE' ? ['search_console', 'site_verification'] : ['analytics'],
          returnUrl: window.location.href,
        });
        window.location.href = result.url;
        return result;
      }
      if (active.action === 'cloudflare') return api.post(`/workspaces/${currentWorkspaceId}/integrations/cloudflare/connect`, { apiToken: credential, zoneName: extra || undefined });
      if (active.action === 'bing') return api.post(`/workspaces/${currentWorkspaceId}/integrations/bing/connect`, { apiKey: credential, siteUrl: extra || undefined });
      if (active.action === 'indexnow') return api.post(`/workspaces/${currentWorkspaceId}/integrations/indexnow/connect`, { key: credential, keyLocation: extra || undefined });
    },
    onSuccess: async () => { setActive(undefined); setCredential(''); setExtra(''); setReconnecting(false); await refresh(); },
  });

  const operate = useMutation({
    mutationFn: async (operation: string) => {
      if (!active || !siteId) return;
      const site = sites.data?.find((item) => item.id === siteId);
      if (operation === 'gsc-properties') {
        const result = await api.get<{ siteEntry?: GoogleProperty[] } | GoogleProperty[]>(`/workspaces/${currentWorkspaceId}/integrations/search-console/properties`);
        const rows = Array.isArray(result) ? result : result.siteEntry ?? [];
        setDiscovery(rows.map((item) => item.siteUrl).filter(Boolean).join('\n') || 'No Search Console properties returned.');
        return;
      }
      if (operation === 'gsc-configure') return api.post(`/workspaces/${currentWorkspaceId}/integrations/search-console/configure`, { siteId, siteUrl: propertyValue || site?.url });
      if (operation === 'gsc-sync') return api.post(`/workspaces/${currentWorkspaceId}/integrations/search-console/sync`, { siteId, dimensions: ['date', 'query', 'page'], rowLimit: 25000 });
      if (operation === 'gsc-sitemap') return api.post(`/workspaces/${currentWorkspaceId}/integrations/search-console/sitemap`, { siteId, sitemapUrl: `${(site?.url ?? '').replace(/\/$/, '')}/sitemap.xml` });
      if (operation === 'ga-configure') return api.post(`/workspaces/${currentWorkspaceId}/integrations/analytics/configure`, { siteId, propertyId: propertyValue });
      if (operation === 'ga-sync') return api.post(`/workspaces/${currentWorkspaceId}/integrations/analytics/sync`, { siteId });
      if (operation === 'bing-sites') {
        const result = await api.get<unknown>(`/workspaces/${currentWorkspaceId}/integrations/bing/sites`);
        setDiscovery(JSON.stringify(result, null, 2));
        return;
      }
      if (operation === 'bing-sync') return api.post(`/workspaces/${currentWorkspaceId}/integrations/bing/sync`, { siteId, siteUrl: propertyValue || site?.url });
      if (operation === 'cf-zones') {
        const result = await api.get<{ result?: CloudflareZone[] }>(`/workspaces/${currentWorkspaceId}/integrations/cloudflare/zones`);
        setDiscovery((result.result ?? []).map((zone) => `${zone.name} · ${zone.id}`).join('\n') || 'No zones returned.');
        return;
      }
      if (operation === 'indexnow-submit') {
        const base = (site?.url ?? '').replace(/\/$/, '');
        return api.post(`/workspaces/${currentWorkspaceId}/integrations/indexnow/submit`, { urls: [base, `${base}/sitemap.xml`] });
      }
    },
    onSuccess: refresh,
  });

  if (integrations.isLoading || sites.isLoading) return <PageLoading rows={6} />;
  if (integrations.isError || sites.isError) return <PageError error={integrations.error || sites.error} retry={() => { integrations.refetch(); sites.refetch(); }} />;
  const find = (type: string) => integrations.data?.find((item) => item.type === type);
  const activeRecord = active ? find(active.type) : undefined;
  const error = connect.error || operate.error;

  return <>
    <PageHeader eyebrow="Connected services" title="Integrations" description="Free-first connectors for search data, analytics, DNS, publishing, media and local AI." actions={<Button variant="secondary" onClick={() => integrations.refetch()}><RefreshCw size={15} /> Refresh status</Button>} />
    <div className="integration-summary"><div><CheckCircle2 size={18} /><strong>{integrations.data?.filter((item) => item.status === 'CONNECTED').length ?? 0}</strong><span>connected</span></div><div><Plug size={18} /><strong>{definitions.length}</strong><span>available connectors</span></div><div><KeyRound size={18} /><strong>Encrypted</strong><span>stored credentials</span></div></div>
    <div className="integration-grid section-gap">{definitions.map((definition) => { const record = find(definition.type); return <Card className="integration-card" key={definition.type}><div className="integration-icon">{definition.icon}</div><div className="integration-card-head"><div><Badge>{definition.category}</Badge><h3>{definition.name}</h3></div><StatusBadge status={record?.status || 'NOT_CONNECTED'} /></div><p>{definition.description}</p><div className="integration-meta"><span>Last sync</span><strong>{formatDate(record?.lastSyncAt)}</strong></div>{record?.lastError ? <p className="integration-error">{record.lastError}</p> : null}<Button variant={record ? 'secondary' : 'primary'} size="sm" onClick={() => definition.action === 'info' ? window.location.assign(definition.type === 'STRAPI' ? '/main-site' : '/settings') : setActive(definition)}>{record ? 'Manage' : 'Connect'} <ExternalLink size={13} /></Button></Card>; })}</div>
    {!definitions.length ? <Card><EmptyState title="No integrations available" description="Integration definitions could not be loaded." /></Card> : null}
    <Modal open={Boolean(active)} onClose={() => setActive(undefined)} title={`${activeRecord ? 'Manage' : 'Connect'} ${active?.name || 'integration'}`} description={active?.description}>
      {error ? <p className="form-banner form-banner-error">{error instanceof Error ? error.message : 'The integration operation failed.'}</p> : null}
      {activeRecord && primary && active?.type === 'GOOGLE_SEARCH_CONSOLE' ? <IntegrationManager siteId={siteId} setSiteId={setSiteId} sites={sites.data ?? []} propertyLabel="Search Console property URL" propertyValue={propertyValue} setPropertyValue={setPropertyValue} discovery={discovery} busy={operate.isPending} actions={[['Discover properties', 'gsc-properties'], ['Save mapping', 'gsc-configure'], ['Sync now', 'gsc-sync'], ['Submit sitemap', 'gsc-sitemap']]} run={(op) => operate.mutate(op)} reconnect={() => connect.mutate()} />
      : activeRecord && primary && active?.type === 'GOOGLE_ANALYTICS' ? <IntegrationManager siteId={siteId} setSiteId={setSiteId} sites={sites.data ?? []} propertyLabel="GA4 property ID" propertyValue={propertyValue} setPropertyValue={setPropertyValue} discovery={discovery} busy={operate.isPending} actions={[['Save mapping', 'ga-configure'], ['Sync now', 'ga-sync']]} run={(op) => operate.mutate(op)} reconnect={() => connect.mutate()} />
      : activeRecord && primary && active?.type === 'BING_WEBMASTER' && !reconnecting ? <IntegrationManager siteId={siteId} setSiteId={setSiteId} sites={sites.data ?? []} propertyLabel="Bing site URL" propertyValue={propertyValue || primary.url} setPropertyValue={setPropertyValue} discovery={discovery} busy={operate.isPending} actions={[['Discover sites', 'bing-sites'], ['Sync now', 'bing-sync']]} run={(op) => operate.mutate(op)} reconnect={() => setReconnecting(true)} />
      : activeRecord && active?.type === 'CLOUDFLARE' && !reconnecting ? <div className="integration-manager"><p>Cloudflare is connected. Validate access by discovering the zones available to this scoped token.</p><div className="form-actions"><Button variant="secondary" loading={operate.isPending} onClick={() => operate.mutate('cf-zones')}>Discover zones</Button><Button variant="secondary" onClick={() => setReconnecting(true)}>Replace token</Button></div>{discovery ? <pre className="integration-output">{discovery}</pre> : null}</div>
      : activeRecord && primary && active?.type === 'INDEXNOW' ? <div className="integration-manager"><p>Submit the selected site homepage and sitemap to participating IndexNow search engines.</p><Field label="Site"><Select value={siteId} onChange={(event) => setSiteId(event.target.value)}>{sites.data?.map((site) => <option value={site.id} key={site.id}>{site.name} · {site.hostname}</option>)}</Select></Field><div className="form-actions"><Button loading={operate.isPending} onClick={() => operate.mutate('indexnow-submit')}>Submit changed URLs</Button></div></div>
      : active?.action === 'google' ? <div className="oauth-panel"><Globe2 size={28} /><h3>Authorize with Google</h3><p>You will be redirected to Google to grant only the selected Search Console or Analytics permissions.</p><Button loading={connect.isPending} onClick={() => connect.mutate()}>Continue to Google <ExternalLink size={15} /></Button></div>
      : active ? <ConnectionForm active={active} credential={credential} setCredential={setCredential} extra={extra} setExtra={setExtra} pending={connect.isPending} submit={() => connect.mutate()} /> : null}
    </Modal>
  </>;
}

function ConnectionForm({ active, credential, setCredential, extra, setExtra, pending, submit }: { active: IntegrationDefinition; credential: string; setCredential: (value: string) => void; extra: string; setExtra: (value: string) => void; pending: boolean; submit: () => void }) {
  const secondLabel = active.action === 'indexnow' ? 'Key location' : active.action === 'bing' ? 'Site URL' : active.action === 'cloudflare' ? 'Zone name' : 'Optional value';
  const placeholder = active.action === 'indexnow' ? 'https://example.com/key.txt' : active.action === 'bing' ? 'https://example.com' : active.action === 'cloudflare' ? 'example.com' : '';
  return <form onSubmit={(event: FormEvent) => { event.preventDefault(); submit(); }}><Field label={active.action === 'indexnow' ? 'IndexNow key' : active.action === 'bing' ? 'Bing API key' : 'API token'} required><Input type="password" required value={credential} onChange={(event) => setCredential(event.target.value)} /></Field><Field label={secondLabel}><Input value={extra} onChange={(event) => setExtra(event.target.value)} placeholder={placeholder} /></Field><div className="form-actions"><Button type="submit" loading={pending}>Save connection</Button></div></form>;
}

function IntegrationManager({ siteId, setSiteId, sites, propertyLabel, propertyValue, setPropertyValue, discovery, busy, actions, run, reconnect }: { siteId: string; setSiteId: (value: string) => void; sites: Site[]; propertyLabel: string; propertyValue: string; setPropertyValue: (value: string) => void; discovery: string; busy: boolean; actions: Array<[string, string]>; run: (operation: string) => void; reconnect: () => void }) {
  return <div className="integration-manager"><Field label="Site"><Select value={siteId} onChange={(event) => setSiteId(event.target.value)}>{sites.map((site) => <option value={site.id} key={site.id}>{site.name} · {site.hostname}</option>)}</Select></Field><Field label={propertyLabel}><Input value={propertyValue} onChange={(event) => setPropertyValue(event.target.value)} /></Field><div className="integration-manager-actions">{actions.map(([label, operation]) => <Button key={operation} size="sm" variant={operation.includes('sync') || operation.includes('submit') ? 'primary' : 'secondary'} loading={busy} onClick={() => run(operation)}>{label}</Button>)}</div>{discovery ? <pre className="integration-output">{discovery}</pre> : null}<button className="text-button" type="button" onClick={reconnect}>Reconnect account</button></div>;
}
