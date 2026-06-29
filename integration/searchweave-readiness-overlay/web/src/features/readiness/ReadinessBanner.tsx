import { useMemo, useState } from "react";
import { useReadiness } from "./ReadinessProvider";

export function ReadinessBanner() {
  const { readiness, loading, error, refresh } =
    useReadiness();
  const [expanded, setExpanded] = useState(false);

  const blocked = useMemo(
    () =>
      readiness?.capabilities.filter(
        (capability) => !capability.ready,
      ) ?? [],
    [readiness],
  );

  if (loading) {
    return (
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-600">
        Checking application readiness…
      </div>
    );
  }

  if (error) {
    return (
      <div className="border-b border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>
            SearchWeave could not verify system readiness:
            {" "}
            {error}
          </span>

          <button
            type="button"
            onClick={() => void refresh()}
            className="font-semibold underline"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!readiness || blocked.length === 0) {
    return null;
  }

  return (
    <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-amber-950">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-semibold">
              SearchWeave requires configuration
            </p>

            <p className="text-sm">
              {blocked.length} function
              {blocked.length === 1 ? "" : "s"} cannot run yet.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="rounded-lg border border-amber-300 bg-white px-4 py-2 text-sm font-semibold"
          >
            {expanded ? "Hide details" : "Show setup steps"}
          </button>
        </div>

        {expanded && (
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {blocked.map((capability) => (
              <div
                key={capability.key}
                className="rounded-xl border border-amber-200 bg-white p-4"
              >
                <p className="font-bold">
                  {capability.label}
                </p>

                <p className="mt-1 text-sm text-slate-600">
                  {capability.message}
                </p>

                <div className="mt-3 flex gap-2">
                  <a
                    href={capability.settingsRoute}
                    className="rounded-lg bg-slate-950 px-3 py-2 text-sm font-semibold text-white"
                  >
                    Configure
                  </a>

                  <a
                    href={capability.docsRoute}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
                  >
                    Instructions
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
