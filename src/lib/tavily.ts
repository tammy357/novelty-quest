import { tavily } from "@tavily/core";

// src/lib/tavily.ts

const apiKey = import.meta.env.VITE_TAVILY_API_KEY;
const USE_MOCK = false; // KEEP THIS TRUE FOR NOW TO TEST

export const searchResearch = async (hypothesis: string) => {
  if (USE_MOCK) {
    console.log("🛠️ Using Mock Tavily Data...");
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return [
      { title: "Defect engineering in Cu-Zn catalysts", url: "https://arxiv.org/1" },
      { title: "Methanol synthesis activation barriers", url: "https://arxiv.org/2" }
    ];
  }

  if (!apiKey) {
    console.error("Missing Tavily API Key");
    return [];
  }

  // Use standard fetch instead of the @tavily/core SDK to avoid the 'agent-base' error
  try {
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        api_key: apiKey,
        query: hypothesis,
        search_depth: "advanced",
        include_domains: ["arxiv.org", "semanticscholar.org"],
        max_results: 5,
      }),
    });

    const data = await response.json();
    return data.results || [];
  } catch (error) {
    console.error("Tavily Fetch Error:", error);
    return [];
  }
};