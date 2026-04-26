import { fetchResearchBundle } from "@/lib/api/research";

// Backward-compatible helper: no browser-exposed API keys.
export const searchResearch = async (hypothesis: string) => {
  const bundle = await fetchResearchBundle({ hypothesis });
  return bundle.papers;
};