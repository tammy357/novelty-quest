import { tavily } from "@tavily/core";

// Use a Vite-compatible env variable
const tvly = tavily({ apiKey: import.meta.env.VITE_TAVILY_API_KEY });

export async function searchLiterature(hypothesis: string) {
  return await tvly.search(hypothesis, {
    searchDepth: "advanced",
    includeDomains: ["arxiv.org", "semanticscholar.org", "nature.com"],
    maxResults: 5
  });
}