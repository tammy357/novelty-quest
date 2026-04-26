import type { ResearchRequest, ResearchResponse } from "../src/types/research";

export type ServerEnv = {
  tavilyApiKey?: string;
  googleGenerativeAiApiKey?: string;
  geminiModel?: string;
};

type TavilyResult = {
  title?: string;
  url?: string;
};

type PlanShape = Pick<ResearchResponse, "protocol" | "budget" | "timeline">;

const DEFAULT_MODEL = "gemini-2.5-flash";

export async function buildResearchBundle(
  request: ResearchRequest,
  env: ServerEnv,
): Promise<ResearchResponse> {
  if (!request.hypothesis?.trim()) {
    throw new Error("Hypothesis is required.");
  }

  if (!env.tavilyApiKey || !env.googleGenerativeAiApiKey) {
    throw new Error("Server API keys are missing.");
  }

  const papers = await searchTavily(request.hypothesis, env.tavilyApiKey);
  const score = calculateNoveltyScore(papers.length);
  const plan = await synthesizePlan(request.hypothesis, papers, env);

  return {
    score,
    papers,
    protocol: plan.protocol,
    budget: plan.budget,
    timeline: plan.timeline,
  };
}

async function searchTavily(hypothesis: string, apiKey: string) {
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
        include_domains: ["arxiv.org", "semanticscholar.org", "nature.com"],
        max_results: 5,
      }),
    });

    if (!response.ok) {
      throw new Error(`Tavily API error: ${response.status}`);
    }

    const data = (await response.json()) as { results?: TavilyResult[] };
    return (data.results ?? [])
      .filter((result) => typeof result.title === "string" && typeof result.url === "string")
      .map((result) => ({ title: result.title as string, url: result.url as string }));
  } catch (error) {
    console.error("Server Tavily Error:", error);
    return [];
  }
}

async function synthesizePlan(hypothesis: string, papers: TavilyResult[], env: ServerEnv): Promise<PlanShape> {
  const model = env.geminiModel || DEFAULT_MODEL;
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.googleGenerativeAiApiKey}`;

  const prompt = `You are a Lab Automation Architect. Return ONLY a valid JSON object.
Hypothesis: "${hypothesis}"
Evidence: ${JSON.stringify(papers.slice(0, 3))}

JSON structure:
{
  "protocol": [{"title": "string", "detail": "string", "duration": "string", "technique": "string"}],
  "budget": [{"item": "string", "supplier": "string", "cat": "string", "cost": 100}],
  "timeline": [{"week": 1, "task": "string"}]
}`;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API error: ${response.status}`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) {
      throw new Error("Gemini returned empty content.");
    }

    const parsed = JSON.parse(raw) as Partial<PlanShape>;
    return {
      protocol: Array.isArray(parsed.protocol) ? parsed.protocol : [],
      budget: Array.isArray(parsed.budget) ? parsed.budget : [],
      timeline: Array.isArray(parsed.timeline) ? parsed.timeline : [],
    };
  } catch (error) {
    console.error("Server Gemini Error:", error);
    return {
      protocol: [],
      budget: [],
      timeline: [],
    };
  }
}

function calculateNoveltyScore(resultCount: number) {
  return Math.min(95, Math.max(0, resultCount * 20));
}
