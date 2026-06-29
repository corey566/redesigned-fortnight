"use client";

import { useEffect, useState } from "react";
import { PortalLoading, usePortalIdentity } from "@/components/PortalGate";
import { PortalShell } from "@/components/PortalShell";
import { apiRequest } from "@/lib/api";

interface BillingSummary {
  configured: boolean;
  customerId: string | null;
  subscriptionId: string | null;
  status: string | null;
  plan: string | null;
  currentPeriodEnd: string | null;
}

export default function BillingPage() {
  const { identity, loading } = usePortalIdentity();
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    if (!identity) return;
    apiRequest<BillingSummary>("/billing/summary").then(setSummary).catch((e) => setError(e.message));
  }, [identity]);

  async function openPortal() {
    setBusy("portal"); setError("");
    try {
      const session = await apiRequest<{ url: string | null }>("/billing/portal", { method: "POST" });
      if (!session.url) throw new Error("Stripe did not return a billing portal URL.");
      window.location.assign(session.url);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to open billing."); }
    finally { setBusy(""); }
  }

  async function checkout(plan: string) {
    setBusy(plan); setError("");
    try {
      const session = await apiRequest<{ url: string | null }>("/billing/checkout", {
        method: "POST",
        body: JSON.stringify({ plan }),
      });
      if (!session.url) throw new Error("Stripe did not return a checkout URL.");
      window.location.assign(session.url);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to start checkout."); }
    finally { setBusy(""); }
  }

  if (loading || !identity) return <PortalShell><PortalLoading /></PortalShell>;

  return (
    <PortalShell>
      <div className="portal-top">
        <div><span className="eyebrow">Subscription</span><h1 style={{ fontSize: "2.8rem", marginTop: 8 }}>Billing</h1></div>
        {summary?.customerId && (
          <button className="btn btn-secondary" onClick={openPortal} disabled={Boolean(busy)}>
            {busy === "portal" ? "Opening…" : "Manage billing"}
          </button>
        )}
      </div>
      {error && <div className="notice">{error}</div>}
      {!summary?.configured && (
        <div className="notice" style={{ marginBottom: 22 }}>
          Stripe has not been configured by the platform administrator. Checkout is unavailable until the billing keys and prices are added.
        </div>
      )}
      {summary?.subscriptionId && (
        <article className="card" style={{ marginBottom: 24 }}>
          <span className="badge">{summary.status ?? "unknown"}</span>
          <h2 style={{ marginTop: 12, textTransform: "capitalize" }}>{summary.plan ?? "Subscription"}</h2>
          <p>
            {summary.currentPeriodEnd
              ? `Current period ends ${new Date(summary.currentPeriodEnd).toLocaleDateString()}.`
              : "Stripe has not supplied a current period end date."}
          </p>
          <p>Your license entitlements are synchronized automatically from this subscription.</p>
        </article>
      )}
      <div className="grid-3">
        {["professional", "agency", "enterprise"].map((plan) => (
          <article className="card" key={plan}>
            <span className="badge">Subscription</span>
            <h2 style={{ textTransform: "capitalize", fontSize: "1.8rem", marginTop: 14 }}>{plan}</h2>
            <p>Stripe Checkout creates or updates the subscription and the central license service issues the matching entitlements.</p>
            <button className="btn btn-primary" style={{ marginTop: 18 }} onClick={() => checkout(plan)} disabled={Boolean(busy) || summary?.configured === false}>
              {busy === plan ? "Opening…" : `Select ${plan}`}
            </button>
          </article>
        ))}
      </div>
    </PortalShell>
  );
}
