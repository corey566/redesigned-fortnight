import { useQuery } from '@tanstack/react-query';
import { BookOpen, ExternalLink, Github, Linkedin, Search } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { PageError, PageLoading } from '@/components/page-state';
import { Badge, Card, CardHeader, EmptyState, Input, PageHeader } from '@/components/ui';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { DocumentationPage } from '@/types';

function renderContent(content: string): ReactNode[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }
    if (line.startsWith('```')) {
      const language = line.slice(3).trim();
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].startsWith('```')) { code.push(lines[index]); index += 1; }
      index += 1;
      blocks.push(<pre className="documentation-code" key={`code-${index}`} data-language={language || undefined}><code>{code.join('\n')}</code></pre>);
      continue;
    }
    if (line.startsWith('### ')) { blocks.push(<h3 key={`h3-${index}`}>{line.slice(4)}</h3>); index += 1; continue; }
    if (line.startsWith('## ')) { blocks.push(<h2 key={`h2-${index}`}>{line.slice(3)}</h2>); index += 1; continue; }
    if (line.startsWith('# ')) { blocks.push(<h1 key={`h1-${index}`}>{line.slice(2)}</h1>); index += 1; continue; }
    if (line.startsWith('- ')) {
      const items: string[] = [];
      while (index < lines.length && lines[index].startsWith('- ')) { items.push(lines[index].slice(2)); index += 1; }
      blocks.push(<ul key={`ul-${index}`}>{items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}</ul>);
      continue;
    }
    if (/^\d+\. /.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\d+\. /.test(lines[index])) { items.push(lines[index].replace(/^\d+\. /, '')); index += 1; }
      blocks.push(<ol key={`ol-${index}`}>{items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}</ol>);
      continue;
    }
    const paragraph: string[] = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() && !/^(#{1,3} |```|- |\d+\. )/.test(lines[index])) { paragraph.push(lines[index]); index += 1; }
    blocks.push(<p key={`p-${index}`}>{paragraph.join(' ')}</p>);
  }
  return blocks;
}

export function HelpPage() {
  const { currentWorkspaceId } = useAuth();
  const [query, setQuery] = useState('');
  const [selectedSlug, setSelectedSlug] = useState<string>();
  const pages = useQuery({ queryKey: ['documentation', currentWorkspaceId], queryFn: () => api.get<DocumentationPage[]>(`/documentation?workspaceId=${currentWorkspaceId}`), enabled: Boolean(currentWorkspaceId) });
  const filtered = useMemo(() => (pages.data ?? []).filter((page) => `${page.title} ${page.summary ?? ''} ${page.category ?? ''} ${page.bodyMarkdown}`.toLowerCase().includes(query.toLowerCase())), [pages.data, query]);
  const selected = (pages.data ?? []).find((page) => page.slug === selectedSlug) ?? filtered[0];
  if (pages.isLoading) return <PageLoading rows={6} />;
  if (pages.isError) return <PageError error={pages.error} retry={() => pages.refetch()} />;
  return <>
    <PageHeader eyebrow="Knowledge center" title="Help and documentation" description="Installation, onboarding, AI-agent, integrations, deployment and operating guides built directly into SearchWeave OS." />
    <div className="help-layout">
      <aside className="help-index"><div className="help-search"><Search size={15} /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search documentation" /></div><div className="help-list">{filtered.map((page) => <button type="button" className={selected?.slug === page.slug ? 'active' : ''} onClick={() => setSelectedSlug(page.slug)} key={page.slug}><BookOpen size={15} /><span><strong>{page.title}</strong><small>{page.category || 'Guide'}</small></span></button>)}</div><div className="author-card"><strong>Created by Mohamed Yazeed Faumy</strong><p>SearchWeave OS · Autonomous SEO Intelligence</p><div><a href="https://www.linkedin.com/in/yazeed-faumy-cassim-189278262/" target="_blank" rel="noreferrer"><Linkedin size={15} /> LinkedIn</a><a href="https://github.com/corey566" target="_blank" rel="noreferrer"><Github size={15} /> GitHub</a></div></div></aside>
      <Card className="documentation-view">{selected ? <><CardHeader title={selected.title} description={selected.summary || undefined} action={<Badge tone="info">{selected.category || 'Guide'}</Badge>} /><article className="documentation-content">{renderContent(selected.bodyMarkdown)}</article></> : <EmptyState title="No documentation found" description="Clear the search or seed the documentation library from the backend." />}</Card>
    </div>
    <Card className="help-footer-card section-gap"><div><ExternalLink size={19} /><span><strong>API reference</strong><small>Interactive Swagger documentation is served by the backend.</small></span></div><a href="/api/v1/docs" target="_blank" rel="noreferrer">Open API docs <ExternalLink size={13} /></a></Card>
  </>;
}
