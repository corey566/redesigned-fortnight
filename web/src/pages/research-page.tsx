import { useMutation, useQuery } from '@tanstack/react-query';
import { BrainCircuit, Database, FileSearch, Search, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { PageError, PageLoading } from '@/components/page-state';
import { Badge, Button, Card, CardHeader, EmptyState, Field, Input, MetricCard, PageHeader, Select } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatNumber, titleCase } from '@/lib/format';

type SemanticStats = { total: number; byType?: Array<{ sourceType: string; _count: number }>; embeddings?: number };
type SearchResult = { id: string; title: string; content: string; sourceType: string; sourceUrl?: string | null; score?: number; metadata?: Record<string, unknown> };

export function ResearchPage() {
  const { currentWorkspaceId } = useAuth();
  const [query, setQuery] = useState('');
  const [sourceType, setSourceType] = useState('');
  const stats = useQuery({ queryKey: ['semantic-stats', currentWorkspaceId], queryFn: () => api.get<SemanticStats>(`/workspaces/${currentWorkspaceId}/semantic/stats`), enabled: Boolean(currentWorkspaceId) });
  const search = useMutation({ mutationFn: () => api.post<SearchResult[]>(`/workspaces/${currentWorkspaceId}/semantic/search`, { query, limit: 20, sourceType: sourceType || undefined }) });
  const reindex = useMutation({ mutationFn: () => api.post(`/workspaces/${currentWorkspaceId}/jobs/memory-reindex`, { force: false }), onSuccess: () => stats.refetch() });
  if (stats.isLoading) return <PageLoading rows={5} />;
  if (stats.isError) return <PageError error={stats.error} retry={() => stats.refetch()} />;
  return <>
    <PageHeader eyebrow="Workspace intelligence" title="Research and semantic memory" description="Search across your main-site content, crawls, competitors, opportunities and internal documentation." actions={<Button variant="secondary" loading={reindex.isPending} onClick={() => reindex.mutate()}><Database size={15} /> Reindex memory</Button>} />
    <div className="grid grid-3"><MetricCard label="Indexed documents" value={formatNumber(stats.data?.total ?? 0)} hint="workspace isolated" icon={<BrainCircuit size={17} />} /><MetricCard label="Vector embeddings" value={formatNumber(stats.data?.embeddings ?? stats.data?.total ?? 0)} hint="local or connected model" icon={<Sparkles size={17} />} /><MetricCard label="Source categories" value={formatNumber(stats.data?.byType?.length ?? 0)} hint="content, crawl and research" icon={<FileSearch size={17} />} /></div>
    <Card className="research-search-card section-gap"><CardHeader title="Search workspace knowledge" description="Use natural language. Results combine semantic similarity with full-text matching." /><form className="research-form" onSubmit={(event: FormEvent) => { event.preventDefault(); search.mutate(); }}><Field label="Question or topic"><div className="large-search"><Search size={19} /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Which competitor topics are missing from our main site?" required /></div></Field><Field label="Source filter"><Select value={sourceType} onChange={(event) => setSourceType(event.target.value)}><option value="">All sources</option><option value="CONTENT">Content</option><option value="CRAWL_PAGE">Crawl pages</option><option value="COMPETITOR_PAGE">Competitor pages</option><option value="OPPORTUNITY">Opportunities</option><option value="DOCUMENTATION">Documentation</option></Select></Field><Button type="submit" loading={search.isPending}>Search memory</Button></form></Card>
    <div className="grid grid-main section-gap"><Card><CardHeader title="Research results" description={search.data ? `${search.data.length} relevant records found` : 'Run a search to retrieve evidence from the workspace.'} />{search.isPending ? <PageLoading rows={5} /> : search.isError ? <PageError error={search.error} /> : search.data?.length ? <div className="research-results">{search.data.map((item) => <article key={item.id}><div><Badge tone="purple">{titleCase(item.sourceType)}</Badge>{item.score !== undefined ? <span>{Math.round(item.score * 100)}% match</span> : null}</div><h3>{item.title}</h3><p>{item.content.slice(0, 420)}{item.content.length > 420 ? '…' : ''}</p>{item.sourceUrl ? <a href={item.sourceUrl} target="_blank" rel="noreferrer">Open source</a> : null}</article>)}</div> : <EmptyState title="Search your SEO knowledge base" description="Ask a question about content, competitors, technical issues or opportunities." />}</Card><Card><CardHeader title="Memory composition" description="Documents grouped by their originating system." /><div className="memory-composition">{stats.data?.byType?.map((item) => <div key={item.sourceType}><span>{titleCase(item.sourceType)}</span><strong>{formatNumber(item._count)}</strong><div><i style={{ width: `${Math.max(5, item._count / Math.max(1, stats.data?.total ?? 1) * 100)}%` }} /></div></div>) || <EmptyState compact title="No indexed sources" description="Run the first analysis or reindex the workspace." />}</div></Card></div>
  </>;
}
