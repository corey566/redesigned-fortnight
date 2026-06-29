import { CapabilityPreconditionError } from "./types";

interface Props {
  error: CapabilityPreconditionError | null;
  onClose: () => void;
}

function navigateTo(path: string): void {
  window.location.assign(path);
}

export function SetupRequiredDialog({
  error,
  onClose,
}: Props) {
  if (!error) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-required-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-amber-700">
              Setup required
            </p>

            <h2
              id="setup-required-title"
              className="mt-1 text-2xl font-bold text-slate-950"
            >
              This function is not ready yet
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-600">
              SearchWeave stopped this action before it failed.
              Complete the items below, then try again.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
            aria-label="Close"
          >
            Close
          </button>
        </div>

        <div className="mt-6 space-y-4">
          {error.capabilities.map((capability) => (
            <section
              key={capability.key}
              className="rounded-xl border border-amber-200 bg-amber-50 p-4"
            >
              <h3 className="font-bold text-slate-950">
                {capability.label}
              </h3>

              <p className="mt-1 text-sm text-slate-700">
                {capability.message}
              </p>

              <div className="mt-4 space-y-3">
                {capability.missing.map((item) => (
                  <div
                    key={`${capability.key}:${item.key}`}
                    className="rounded-lg bg-white p-4 shadow-sm"
                  >
                    <p className="font-semibold text-slate-900">
                      {item.label}
                    </p>

                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      {item.reason}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          navigateTo(item.settingsRoute)
                        }
                        className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white"
                      >
                        {item.actionLabel ?? "Configure now"}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          navigateTo(item.docsRoute)
                        }
                        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800"
                      >
                        View instructions
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
