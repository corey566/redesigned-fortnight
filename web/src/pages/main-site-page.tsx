import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, ArrowRight, CheckCircle2, FileSearch, Globe2, Link2, Plug, Plus, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Modal } from '@/components/modal';
import { PageError, PageLoading } from '@/components/page-state';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, KeyValue, MetricCard, PageHeader, StatusBadge, Table } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, formatNumber } from '@/lib/format';
import type { ContentItem, JobRecord, Site } from '@/types';

type RenderedCheck = { id: string; url: string; statusCode: number; score: number; checkedAt: string; issues?: unknown };

export function MainSitePage() {
  const { currentWorkspaceId } = useAuth();
  const queryClient = useQueryClient();
  const [siteModal, setSiteModal] = useState(false);
  const [strapiModal, setStrapiModal] = useState(false);
  const [siteForm, setSiteForm] = useState({ name: '', url: '', hostname: '', language: 'en', country: '' });
  const [strapiForm, setStrapiForm] = useState({ baseUrl: '', apiToken: '', contentTypeUid: 'api::blog.blog', version: '5', supportsDraftPublish: true });

  const sites = useQuery({ queryKey: ['sites', currentWorkspaceId], queryFn: () => api.get<Site[]>(`/workspaces/${currentWorkspaceId}/sites`), enabled: Boolean(currentWorkspaceId) });
  const primary = useMemo(() => sites.data?.find((site) => site.isPrimary || site.type === 'MAIN'), [sites.data]);
  const content = useQuery({ queryKey: ['content', currentWorkspaceId, primary?.id], queryFn: () => api.get<ContentItem[]>(`/workspaces/${currentWorkspaceId}/content?siteId=${primary?.id}`), enabled: Boolean(currentWorkspaceId && primary?.id) });
  const checks = useQuery({ queryKey: ['rendered-checks', currentWorkspaceId, primary?.id], queryFn: () => api.get<RenderedCheck[]>(`/workspaces/${currentWorkspaceId}/rendered-checks?siteId=${primary?.id}`), enabled: Boolean(currentWorkspaceId && primary?.id) });
  const jobs = useQuery({ queryKey: ['jobs', currentWorkspaceId], queryFn: () => api.get<JobRecord[]>(`/workspaces/${currentWorkspaceId}/jobs`), enabled: Boolean(currentWorkspaceId) });

  const createSite = useMutation({
    mutationFn: () => api.post<Site>(`/workspaces/${currentWorkspaceId}/sites`, { ...siteForm, hostname: siteForm.hostname || new URL(siteForm.url).hostname, type: 'MAIN', isPrimary: true }),
    onSuccess: async () => { setSiteModal(false); await queryClient.invalidateQueries({ queryKey: ['sites', currentWorkspaceId] }); },
  });
  const connectStrapi = useMutation({
    mutationFn: () => api.post(`/workspaces/${currentWorkspaceId}/sites/${primary?.id}/integrations/strapi/connect`, {
      ...strapiForm,
      fieldMapping: { title: 'title', slug: 'slug', body: 'content', excerpt: 'summary', featuredImage: 'cover', metaTitle: 'seo.metaTitle', metaDescription: 'seo.metaDescription', canonical: 'seo.canonicalURL', status: 'publishedAt' },
    }),
    onSuccess: async () => { setStrapiModal(false); await queryClient.invalidateQueries({ queryKey: ['sites', currentWorkspaceId] }); },
  });
  const runJob = useMutation({
    mutationFn: ({ endpoint, body }: { endpoint: string; body: Record<string, unknown> }) => api.post(`/workspaces/${currentWorkspaceId}/jobs/${endpoint}`, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['jobs', currentWorkspaceId] }),
  });

  if (sites.isLoading) return <PageLoading rows={6} />;
  if (sites.isError) return <PageError error={sites.error} retry={() => sites.refetch()} />;
  if (!primary) return <><PageHeader eyebrow="Main site" title="Connect your primary website" description="Register the website SearchWeave should analyze, improve and compare against competitors." /><Card><EmptyState title="No main site configured" description="Add the public website first. You can connect Strapi immediately afterward." action={<Button onClick={() => setSiteModal(true)}><Plus size={15} /> Add main site</Button>} /></Card><SiteModal open={siteModal} close={() => setSiteModal(false)} form={siteForm} setForm={setSiteForm} submit={(event) => { event.preventDefault(); createSite.mutate(); }} loading={createSite.isPending} /></>;

  const published = content.data?.filter((item) => item.status === 'PUBLISHED').length ?? 0;
  const drafts = content.data?.filter((item) => item.status === 'DRAFT').length ?? 0;
  const latestCheck = checks.data?.[0];
  const recentJobs = jobs.data?.filter((job) => ['crawl', 'strapi-sync', 'rendered-verify'].includes(job.type)).slice(0, 5) ?? [];

  return (
    <>
      <PageHeader eyebrow="Main site" title={primary.name} description="Content, technical SEO and publishing control for the primary website." actions={<><Button variant="secondary" onClick={() => runJob.mutate({ endpoint: 'crawl', body: { siteId: primary.id, maxPages: 100 } })}><FileSearch size={15} /> Crawl site</Button><Button onClick={() => runJob.mutate({ endpoint: 'strapi-sync', body: { siteId: primary.id } })}><RefreshCw size={15} /> Sync content</Button></>} />
      <Card className="site-identity-card"><div className="site-identity"><span><Globe2 size={24} /></span><div><strong>{primary.hostname}</strong><a href={primary.url} target="_blank" rel="noreferrer">{primary.url} <ArrowRight size={12} /></a></div></div><div className="site-identity-meta"><StatusBadge status={primary.status} /><Badge tone="info">{primary.language || 'en'}</Badge>{primary.country ? <Badge>{primary.country}</Badge> : null}</div></Card>
      <div className="grid grid-4 section-gap">
        <MetricCard label="Content items" value={formatNumber(content.data?.length ?? 0)} hint="synced from Strapi" icon={<Sparkles size={17} />} />
        <MetricCard label="Published" value={formatNumber(published)} hint="live articles" icon={<CheckCircle2 size={17} />} />
        <MetricCard label="Drafts" value={formatNumber(drafts)} hint="awaiting review" icon={<Activity size={17} />} />
        <MetricCard label="Rendered score" value={latestCheck?.score ? Math.round(latestCheck.score) : '—'} hint={latestCheck ? formatDate(latestCheck.checkedAt) : 'not checked'} icon={<ShieldCheck size={17} />} />
      </div>
      <div className="grid grid-main section-gap">
        <div className="stack">
          <Card>
            <CardHeader title="Recent content" description="Latest articles synchronized from the configured CMS." action={<Button size="sm" variant="secondary" onClick={() => window.location.assign('/content')}>Open pipeline</Button>} />
            {content.isLoading ? <PageLoading rows={4} /> : content.data?.length ? <Table><thead><tr><th>Article</th><th>Status</th><th>Updated</th><th>SEO metadata</th></tr></thead><tbody>{content.data.slice(0, 8).map((item) => <tr key={item.id}><td><span className="table-title">{item.title}</span><span className="table-subtitle">/{item.slug || 'unspecified-slug'}</span></td><td><StatusBadge status={item.status} /></td><td>{formatDate(item.updatedAt)}</td><td>{item.seo?.metaTitle && item.seo?.metaDescription ? <Badge tone="positive">Complete</Badge> : <Badge tone="warning">Needs work</Badge>}</td></tr>)}</tbody></Table> : <EmptyState compact title="No content synchronized" description="Connect Strapi, then run the content synchronization job." />}
          </Card>
          <Card>
            <CardHeader title="Recent site operations" description="Crawls, CMS synchronization and rendered-page verification." />
            {recentJobs.length ? <Table><thead><tr><th>Operation</th><th>Status</th><th>Progress</th><th>Created</th></tr></thead><tbody>{recentJobs.map((job) => <tr key={job.id}><td>{job.type.replaceAll('-', ' ')}</td><td><StatusBadge status={job.status} /></td><td>{job.progress ?? 0}%</td><td>{formatDate(job.createdAt)}</td></tr>)}</tbody></Table> : <EmptyState compact title="No operations yet" description="Run a crawl or synchronize Strapi to begin collecting site data." />}
          </Card>
        </div>
        <div className="stack">
          <Card>
            <CardHeader title="CMS connection" description="Strapi content and media publishing." action={<Button size="sm" variant="secondary" onClick={() => setStrapiModal(true)}><Plug size={14} /> {primary.cmsConnection ? 'Edit' : 'Connect'}</Button>} />
            <div className="card-body-list"><KeyValue label="Provider" value={primary.cmsConnection?.provider || 'Strapi'} /><KeyValue label="Status" value={<StatusBadge status={primary.cmsConnection?.status || 'NOT_CONNECTED'} />} /><KeyValue label="Endpoint" value={primary.cmsConnection?.baseUrl || 'Not configured'} /><KeyValue label="Content type" value={primary.cmsConnection?.contentTypeUid || 'Not mapped'} /><KeyValue label="Last checked" value={formatDate(primary.cmsConnection?.lastCheckedAt)} /></div>
          </Card>
          <Card>
            <CardHeader title="Quick actions" description="Run common main-site operations." />
            <div className="action-list"><button type="button" onClick={() => runJob.mutate({ endpoint: 'rendered-verify', body: { siteId: primary.id, url: primary.url } })}><ShieldCheck size={17} /><span><strong>Verify rendered page</strong><small>Inspect live metadata, headings and links.</small></span><ArrowRight size={15} /></button><button type="button" onClick={() => window.location.assign('/opportunities')}><Sparkles size={17} /><span><strong>Review opportunities</strong><small>See technical and content gaps.</small></span><ArrowRight size={15} /></button><button type="button" onClick={() => window.location.assign('/research')}><Link2 size={17} /><span><strong>Search workspace memory</strong><small>Find related content and evidence.</small></span><ArrowRight size={15} /></button></div>
          </Card>
        </div>
      </div>
      <SiteModal open={siteModal} close={() => setSiteModal(false)} form={siteForm} setForm={setSiteForm} submit={(event) => { event.preventDefault(); createSite.mutate(); }} loading={createSite.isPending} />
      <Modal open={strapiModal} onClose={() => setStrapiModal(false)} title="Connect Strapi" description="Credentials are encrypted by the backend before storage."><form onSubmit={(event) => { event.preventDefault(); connectStrapi.mutate(); }}><div className="form-grid"><Field label="Strapi base URL" required><Input type="url" required value={strapiForm.baseUrl} onChange={(event) => setStrapiForm({ ...strapiForm, baseUrl: event.target.value })} placeholder="https://cms.example.com" /></Field><Field label="Content type UID" required><Input required value={strapiForm.contentTypeUid} onChange={(event) => setStrapiForm({ ...strapiForm, contentTypeUid: event.target.value })} /></Field></div><Field label="API token" required><Input type="password" required value={strapiForm.apiToken} onChange={(event) => setStrapiForm({ ...strapiForm, apiToken: event.target.value })} /></Field><div className="form-grid"><Field label="Strapi version"><Input value={strapiForm.version} onChange={(event) => setStrapiForm({ ...strapiForm, version: event.target.value })} /></Field><Field label="Draft and publish"><select className="input" value={String(strapiForm.supportsDraftPublish)} onChange={(event) => setStrapiForm({ ...strapiForm, supportsDraftPublish: event.target.value === 'true' })}><option value="true">Supported</option><option value="false">Custom publishing</option></select></Field></div><div className="form-actions"><Button type="button" variant="secondary" onClick={() => setStrapiModal(false)}>Cancel</Button><Button type="submit" loading={connectStrapi.isPending}>Save connection</Button></div></form></Modal>
    </>
  );
}

function SiteModal({ open, close, form, setForm, submit, loading }: { open: boolean; close: () => void; form: { name: string; url: string; hostname: string; language: string; country: string }; setForm: (value: typeof form) => void; submit: (event: FormEvent) => void; loading: boolean }) {
  return <Modal open={open} onClose={close} title="Add the main site" description="Register the public frontend URL. Strapi is connected separately."><form onSubmit={submit}><Field label="Site name" required><Input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field><Field label="Public URL" required><Input required type="url" value={form.url} onChange={(event) => setForm({ ...form, url: event.target.value })} placeholder="https://example.com" /></Field><div className="form-grid"><Field label="Language"><Input value={form.language} onChange={(event) => setForm({ ...form, language: event.target.value })} /></Field><Field label="Country"><Input value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value })} placeholder="LK" /></Field></div><div className="form-actions"><Button type="button" variant="secondary" onClick={close}>Cancel</Button><Button type="submit" loading={loading}>Add site</Button></div></form></Modal>;
}
