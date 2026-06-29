import { CapabilityButton } from "../web/src/features/readiness/CapabilityButton";
import { apiFetch } from "../web/src/lib/apiFetch";

export function StartCompetitorAnalysisButton() {
  async function startAnalysis() {
    await apiFetch("/api/v1/analysis/competitors", {
      method: "POST",
      body: JSON.stringify({
        mainSiteId: "example",
        competitorUrls: [],
      }),
    });
  }

  return (
    <CapabilityButton
      capabilities={[
        "crawler",
        "competitorAnalysis",
        "aiGeneration",
      ]}
      onReady={startAnalysis}
      className="rounded-lg bg-slate-950 px-4 py-2 font-semibold text-white"
    >
      Start comparison
    </CapabilityButton>
  );
}
