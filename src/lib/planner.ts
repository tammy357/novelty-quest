import { fetchResearchBundle } from "@/lib/api/research";

// Backward-compatible helper: synthesis now happens server-side.
export async function synthesizePlan(hypothesis: string, _researchPapers: unknown[]) {
  const bundle = await fetchResearchBundle({ hypothesis });
  return {
    protocol: bundle.protocol,
    budget: bundle.budget,
    timeline: bundle.timeline,
  };
}