import { useMutation, useQuery } from '@tanstack/react-query';
import { Bot, Check, ChevronRight, Send, ShieldCheck, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Button, EmptyState, StatusBadge, Textarea } from './ui';

type Conversation = { id: string; title?: string | null; createdAt: string; messages?: AgentMessage[] };
type AgentMessage = { id?: string; role: 'USER' | 'ASSISTANT' | 'TOOL' | string; content: string; createdAt?: string };
type Approval = { id: string; actionType: string; status: string; reason?: string | null; payload?: { args?: Record<string, unknown> } | null; createdAt: string };
type AgentResult = { conversationId: string; message?: string; content?: string; response?: string; status?: string; approval?: Approval };

export function AgentPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { currentWorkspaceId } = useAuth();
  const [message, setMessage] = useState('');
  const [conversationId, setConversationId] = useState<string>();
  const [localMessages, setLocalMessages] = useState<AgentMessage[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  const conversations = useQuery({
    queryKey: ['agent-conversations', currentWorkspaceId],
    queryFn: () => api.get<Conversation[]>(`/workspaces/${currentWorkspaceId}/agent/conversations`),
    enabled: Boolean(open && currentWorkspaceId),
  });
  const approvals = useQuery({
    queryKey: ['agent-approvals', currentWorkspaceId],
    queryFn: () => api.get<Approval[]>(`/workspaces/${currentWorkspaceId}/agent/approvals`),
    enabled: Boolean(open && currentWorkspaceId),
    refetchInterval: 10_000,
  });
  const send = useMutation({
    mutationFn: (text: string) => api.post<AgentResult>(`/workspaces/${currentWorkspaceId}/agent/chat`, { message: text, conversationId }),
    onSuccess: (result) => {
      setConversationId(result.conversationId);
      setLocalMessages((current) => [...current, { role: 'ASSISTANT', content: result.message ?? result.content ?? result.response ?? 'The request has been processed.' }]);
      void conversations.refetch();
      void approvals.refetch();
    },
    onError: (error) => setLocalMessages((current) => [...current, { role: 'ASSISTANT', content: error instanceof Error ? error.message : 'The request failed.' }]),
  });
  const decide = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) => api.post(`/workspaces/${currentWorkspaceId}/agent/approvals/${id}/decision`, { approve }),
    onSuccess: () => approvals.refetch(),
  });

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [localMessages, send.isPending]);
  useEffect(() => { if (!open) setMessage(''); }, [open]);
  if (!open) return null;

  const submit = () => {
    const value = message.trim();
    if (!value || send.isPending) return;
    setLocalMessages((current) => [...current, { role: 'USER', content: value }]);
    setMessage('');
    send.mutate(value);
  };

  return (
    <aside className="agent-panel" aria-label="SearchWeave AI agent">
      <header className="agent-header">
        <div className="agent-avatar"><Bot size={19} /></div>
        <div><strong>SearchWeave Agent</strong><span><i /> Workspace-aware assistant</span></div>
        <button type="button" onClick={onClose} aria-label="Close AI agent"><X size={19} /></button>
      </header>
      <div className="agent-content">
        {approvals.data?.some((item) => item.status === 'PENDING') ? (
          <section className="agent-approvals">
            <div className="agent-section-title"><ShieldCheck size={15} /> Awaiting approval</div>
            {approvals.data.filter((item) => item.status === 'PENDING').slice(0, 3).map((approval) => (
              <div className="approval-card" key={approval.id}>
                <div><strong>{approval.actionType.replaceAll('_', ' ')}</strong><StatusBadge status={approval.status} /></div>
                <p>{approval.reason || 'The agent needs permission before executing this workspace action.'}</p>
                <div><Button size="sm" variant="secondary" onClick={() => decide.mutate({ id: approval.id, approve: false })}><X size={13} /> Reject</Button><Button size="sm" onClick={() => decide.mutate({ id: approval.id, approve: true })}><Check size={13} /> Approve</Button></div>
              </div>
            ))}
          </section>
        ) : null}
        <div className="agent-messages">
          {localMessages.length === 0 ? (
            <EmptyState compact title="What should we improve?" description="Ask about rankings, competitors, content, deployments, integrations, or instruct the agent to prepare an action." />
          ) : localMessages.map((item, index) => (
            <div className={`agent-message agent-message-${item.role.toLowerCase()}`} key={`${index}-${item.content.slice(0, 12)}`}>
              <span>{item.role === 'USER' ? 'You' : 'Agent'}</span>
              <p>{item.content}</p>
            </div>
          ))}
          {send.isPending ? <div className="agent-message agent-message-assistant"><span>Agent</span><div className="typing"><i /><i /><i /></div></div> : null}
          <div ref={bottomRef} />
        </div>
        {conversations.data?.length ? (
          <details className="agent-history">
            <summary>Recent conversations <ChevronRight size={14} /></summary>
            {conversations.data.slice(0, 5).map((item) => <button key={item.id} type="button" onClick={() => setConversationId(item.id)}>{item.title || 'Untitled conversation'}</button>)}
          </details>
        ) : null}
      </div>
      <footer className="agent-composer">
        <Textarea value={message} rows={3} placeholder="Ask a question or tell the agent what to do…" onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submit(); } }} />
        <div><span>Enter to send · Shift+Enter for a new line</span><Button size="icon" aria-label="Send message" loading={send.isPending} onClick={submit}><Send size={17} /></Button></div>
      </footer>
    </aside>
  );
}
