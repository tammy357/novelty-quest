import type { ResearchRequest, ResearchResponse } from "@/types/research";

export async function fetchResearchBundle(payload: ResearchRequest): Promise<ResearchResponse> {
  const response = await fetch("/api/research", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const text = await response.text();
    let detail = text;
    try {
      const parsed = JSON.parse(text) as { error?: string };
      if (parsed.error) detail = parsed.error;
    } catch {
      // Non-JSON error body; fall back to the raw text.
    }
    throw new Error(detail || `Research API error: ${response.status}`);
  }

  return (await response.json()) as ResearchResponse;
}
