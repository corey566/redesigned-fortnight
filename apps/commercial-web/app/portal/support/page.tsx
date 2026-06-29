"use client";

import { FormEvent, useEffect, useState } from "react";
import { PortalLoading, usePortalIdentity } from "@/components/PortalGate";
import { PortalShell } from "@/components/PortalShell";
import { apiRequest } from "@/lib/api";

interface Message { id: string; body: string; createdAt: string; }
interface Ticket {
  id: string; subject: string; status: string; priority: string; updatedAt: string; messages: Message[];
}

export default function SupportPage() {
  const { identity, loading } = usePortalIdentity();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  function load() {
    apiRequest<Ticket[]>("/support/tickets").then(setTickets).catch((e) => setError(e.message));
  }
  useEffect(() => { if (identity) load(); }, [identity]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSending(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest("/support/tickets", {
        method: "POST",
        body: JSON.stringify({
          subject: form.get("subject"),
          message: form.get("message"),
          priority: form.get("priority"),
        }),
      });
      event.currentTarget.reset();
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to create ticket."); }
    finally { setSending(false); }
  }

  if (loading || !identity) return <PortalShell><PortalLoading /></PortalShell>;

  return (
    <PortalShell>
      <div className="portal-top">
        <div><span className="eyebrow">Help</span><h1 style={{ fontSize: "2.8rem", marginTop: 8 }}>Support</h1></div>
      </div>
      <div className="grid-2">
        <form className="form card" onSubmit={submit}>
          <h2 style={{ fontSize: "1.8rem" }}>Open a ticket</h2>
          <div className="field"><label htmlFor="subject">Subject</label><input id="subject" name="subject" required minLength={3} /></div>
          <div className="field"><label htmlFor="priority">Priority</label><select id="priority" name="priority" defaultValue="NORMAL"><option>LOW</option><option>NORMAL</option><option>HIGH</option><option>URGENT</option></select></div>
          <div className="field"><label htmlFor="message">Details</label><textarea id="message" name="message" rows={8} required minLength={3} placeholder="Include version, expected behavior, actual behavior, and sanitized error details." /></div>
          {error && <p className="error">{error}</p>}
          <button className="btn btn-primary" disabled={sending}>{sending ? "Submitting…" : "Create ticket"}</button>
        </form>
        <div style={{ display: "grid", gap: 14 }}>
          {tickets.map((ticket) => (
            <article className="card" key={ticket.id}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <h3>{ticket.subject}</h3><span className="badge">{ticket.status}</span>
              </div>
              <p>{ticket.priority} · Updated {new Date(ticket.updatedAt).toLocaleString()}</p>
              {ticket.messages.at(-1) && <p style={{ marginTop: 12 }}>{ticket.messages.at(-1)?.body}</p>}
            </article>
          ))}
          {!tickets.length && <div className="card">No support tickets yet.</div>}
        </div>
      </div>
    </PortalShell>
  );
}
