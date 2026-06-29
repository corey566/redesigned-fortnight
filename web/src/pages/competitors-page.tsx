import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, FileSearch, Globe2, Plus, Radar, RefreshCw, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Modal } from '@/components/modal';
import { PageError, PageLoading } from '@/components/page-state';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, MetricCard, PageHeader, Select, StatusBadge, Table } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, formatNumber, titleCase } from '@/lib/format';
import type { Competitor, Opportunity } from '@/types';

export function CompetitorsPage() {
  const { currentWorkspaceId } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', domain: '', kind: 'SEARCH', country: '', language: 'en' });
  const competitors = useQuery({ queryKey: ['competitors', currentWorkspaceId], queryFn: () => api.get<Competitor[]>(`/workspaces/${currentWorkspaceId}/competitors`), enabled: Boolean(currentWorkspaceId) });
  const opportunities = useQuery({ queryKey: ['opportunities', currentWorkspaceId], queryFn: () => api.get<Opportunity[]>(`/workspaces/${currentWorkspaceId}/opportunities`), enabled: Boolean(currentWorkspaceId) });
  const create = useMutation({ mutationFn: () => api.post(`/workspaces/${currentWorkspaceId}/competitors`, form), onSuccess: async () => { setOpen(false); setForm({ name: '', domain: '', kind: 'SEARCH', country: '', language: 'en' }); await queryClient.invalidateQueries({ queryKey: ['competitors', currentWorkspaceId] }); } });
  const action = useMutation({ mutationFn: ({ endpoint, body }: { endpoint: string; body?: Record<string, unknown> }) => api.post(`/workspaces/${currentWorkspaceId}/${endpoint}`, body), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['opportunities', currentWorkspaceId] }) });

  if (competitors.isLoading) return <PageLoading rows={6} />;
  if (competitors.isError) return <PageError error={competitors.error} retry={() => competitors.refetch()} />;
  const contentGaps = opportunities.data?.filter((item) => item.type === 'CONTENT_GAP').length ?? 0;
  const active = competitors.data?.filter((item) => item.status === 'ACTIVE').length ?? 0;

  return <>
    <PageHeader eyebrow="Competitive intelligence" title="Competitors" description="Track direct, search and content competitors as the central evidence source for SEO decisions." actions={<><Button variant="secondary" loading={action.isPending} onClick={() => action.mutate({ endpoint: 'jobs/analyze-opportunities' })}><RefreshCw size={15} /> Re-analyze</Button><Button onClick={() => setOpen(true)}><Plus size={15} /> Add competitor</Button></>} />
    <div className="grid grid-3"><MetricCard label="Competitors tracked" value={formatNumber(competitors.data?.length ?? 0)} hint={`${active} active`} icon={<Radar size={17} />} /><MetricCard label="Content gaps" value={formatNumber(contentGaps)} hint="open opportunities" icon={<Sparkles size={17} />} /><MetricCard label="Comparison coverage" value={competitors.data?.length ? 'Ready' : 'Waiting'} hint="main site vs market" icon={<BarChart3 size={17} />} /></div>
    <Card className="section-gap"><CardHeader title="Competitor registry" description="Domains used for crawling, topic comparison and opportunity scoring." />{competitors.data?.length ? <Table><thead><tr><th>Competitor</th><th>Type</th><th>Market</th><th>Status</th><th>Added</th><th>Action</th></tr></thead><tbody>{competitors.data.map((item) => <tr key={item.id}><td><span className="table-title">{item.name}</span><span className="table-subtitle">{item.domain}</span></td><td><Badge tone="purple">{titleCase(item.kind)}</Badge></td><td>{[item.country, item.language?.toUpperCase()].filter(Boolean).join(' · ') || 'Global'}</td><td><StatusBadge status={item.status} /></td><td>{formatDate(item.createdAt)}</td><td><Button size="sm" variant="secondary" loading={action.isPending} onClick={() => action.mutate({ endpoint: 'jobs/crawl', body: { competitorId: item.id, maxPages: 50 } })}><FileSearch size={13} /> Crawl</Button></td></tr>)}</tbody></Table> : <EmptyState title="No competitors registered" description="Add domains that compete for the same audience, topics or commercial intent." action={<Button onClick={() => setOpen(true)}><Plus size={15} /> Add competitor</Button>} />}</Card>
    <Card className="section-gap"><CardHeader title="How competitor intelligence is used" description="SearchWeave never copies competitor content. It identifies unmet intent, structural gaps and opportunities for original value." /><div className="principle-grid"><div><Globe2 size={19} /><strong>Coverage</strong><span>Find useful topics competitors cover that the main site does not.</span></div><div><Sparkles size={19} /><strong>Freshness</strong><span>Detect recently updated pages and content that may require a refresh.</span></div><div><BarChart3 size={19} /><strong>Structure</strong><span>Compare headings, media, metadata, schema and internal links.</span></div></div></Card>
    <Modal open={open} onClose={() => setOpen(false)} title="Add competitor" description="Enter a domain without a path. SearchWeave will normalize it before storage."><form onSubmit={(event: FormEvent) => { event.preventDefault(); create.mutate(); }}><Field label="Name" required><Input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field><Field label="Domain" required><Input required value={form.domain} onChange={(event) => setForm({ ...form, domain: event.target.value.replace(/^https?:\/\//, '').replace(/\/$/, '') })} placeholder="competitor.com" /></Field><div className="form-grid"><Field label="Competitor type"><Select value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}><option value="SEARCH">Search competitor</option><option value="DIRECT">Direct business competitor</option><option value="CONTENT">Content publisher</option><option value="MARKETPLACE">Marketplace</option></Select></Field><Field label="Language"><Input value={form.language} onChange={(event) => setForm({ ...form, language: event.target.value })} /></Field></div><Field label="Country"><Input value={form.country} onChange={(event) => setForm({ ...form, country: event.target.value })} placeholder="Optional country code" /></Field><div className="form-actions"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" loading={create.isPending}>Add competitor</Button></div></form></Modal>
  </>;
}
