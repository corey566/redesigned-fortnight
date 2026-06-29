import { FormEvent, useEffect, useState } from "react";
import { apiFetch } from "../../lib/apiFetch";
import type { LicenseStatus } from "./types";

function formatDate(value?: string): string {
  if (!value) return "Not set";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function LicenseSettingsPanel() {
  const [status, setStatus] = useState<LicenseStatus | null>(null);
  const [activationKey, setActivationKey] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      setStatus(await apiFetch<LicenseStatus>("/api/v1/system/license"));
      setMessage(null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to load license status.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function activate(event: FormEvent) {
    event.preventDefault();
    if (!activationKey.trim()) return;
    setSubmitting(true);
    try {
      const next = await apiFetch<LicenseStatus>("/api/v1/system/license/activate", {
        method: "POST",
        body: JSON.stringify({ activationKey: activationKey.trim() }),
      });
      setStatus(next);
      setActivationKey("");
      setMessage("SearchWeave was activated successfully.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "License activation failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function refresh() {
    setSubmitting(true);
    try {
      const next = await apiFetch<LicenseStatus>("/api/v1/system/license/refresh", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setStatus(next);
      setMessage("License entitlements were refreshed successfully.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "License refresh failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-6" aria-labelledby="license-settings-heading">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Commercial licensing
        </p>
        <h1 id="license-settings-heading" className="mt-1 text-3xl font-bold text-slate-950">
          SearchWeave license
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Activate this installation with a key from the SearchWeave customer portal. The signed
          entitlement is cached locally so licensed functions can continue during a temporary
          commercial-service outage until the offline grace period ends.
        </p>
      </header>

      {message && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800" role="status">
          {message}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-950">Current status</h2>
              <p className="mt-1 text-sm text-slate-600">
                {loading ? "Checking license…" : status?.message ?? "No status is available."}
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-slate-700">
              {status?.state ?? "unknown"}
            </span>
          </div>

          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="font-semibold text-slate-500">Edition</dt>
              <dd className="mt-1 font-bold text-slate-950">{status?.payload?.edition ?? "Not activated"}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="font-semibold text-slate-500">Customer</dt>
              <dd className="mt-1 font-bold text-slate-950">{status?.payload?.customerName ?? "—"}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="font-semibold text-slate-500">Expires</dt>
              <dd className="mt-1 font-bold text-slate-950">{formatDate(status?.expiresAt)}</dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <dt className="font-semibold text-slate-500">Grace ends</dt>
              <dd className="mt-1 font-bold text-slate-950">{formatDate(status?.graceEndsAt)}</dd>
            </div>
          </dl>

          {status?.payload?.features?.length ? (
            <div className="mt-5">
              <h3 className="text-sm font-bold text-slate-950">Enabled features</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {status.payload.features.map((feature) => (
                  <span key={feature} className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
                    {feature}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={submitting || !status?.payload?.activationId}
              className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Working…" : "Refresh entitlements"}
            </button>
            <a
              href="/docs/licensing/activation"
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800"
            >
              View activation guide
            </a>
          </div>
        </article>

        <form onSubmit={activate} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-950">Activate this installation</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Copy the activation key from the customer portal under Licenses. Keys are shown only to
            authorized organization owners, administrators, and billing managers.
          </p>
          <label className="mt-5 block text-sm font-bold text-slate-900" htmlFor="activation-key">
            Activation key
          </label>
          <input
            id="activation-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={activationKey}
            onChange={(event) => setActivationKey(event.target.value)}
            placeholder="sw_live_…"
            className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 font-mono text-sm outline-none focus:border-slate-950"
            required
            minLength={20}
          />
          <button
            type="submit"
            disabled={submitting || activationKey.trim().length < 20}
            className="mt-4 w-full rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Activating…" : "Activate SearchWeave"}
          </button>
          <p className="mt-3 text-xs leading-5 text-slate-500">
            The activation key is sent only to your configured SearchWeave commercial license
            endpoint. It is not written to the local license file.
          </p>
        </form>
      </div>
    </section>
  );
}
