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
    throw new Error(`Research API error: ${response.status} ${text}`);
  }

  return (await response.json()) as ResearchResponse;
}
