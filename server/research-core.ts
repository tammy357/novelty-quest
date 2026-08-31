import type { ResearchRequest, ResearchResponse } from "../src/types/research";

export type ServerEnv = {
  tavilyApiKey?: string;
  groqApiKey?: string;
  groqModel?: string;
  googleGenerativeAiApiKey?: string;
  geminiModel?: string;
};

type TavilyResult = {
  title?: string;
  url?: string;
};

type PlanShape = Pick<ResearchResponse, "protocol" | "budget" | "timeline">;

const DEFAULT_MODEL = "gemini-2.5-flash";
const GROQ_RESPONSES_URL = "https://api.groq.com/openai/v1/responses";

function extractJsonObject(text: string): string | null {
  const firstBrace = text.indexOf("{");
  if (firstBrace === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = firstBrace; i < text.length; i++) {
    const char = text[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (char === "\\") {
      escaped = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return text.slice(firstBrace, i + 1);
      }
    }
  }

  return null;
}

export async function buildResearchBundle(
  request: ResearchRequest,
  env: ServerEnv,
): Promise<ResearchResponse> {
  if (!request.hypothesis?.trim()) {
    throw new Error("Hypothesis is required.");
  }

  const missing: string[] = [];
  if (!env.tavilyApiKey) missing.push("TAVILY_API_KEY");
  if (!env.groqApiKey && !env.googleGenerativeAiApiKey) {
    missing.push("GROQ_API_KEY (or GOOGLE_GENERATIVE_AI_API_KEY)");
  }
  if (missing.length > 0) {
    throw new Error(
      `Server API keys are missing: ${missing.join(", ")}. Copy .env.example to .env and fill them in, then restart the dev server.`,
    );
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
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      query: hypothesis,
      search_depth: "advanced",
      include_domains: ["arxiv.org", "semanticscholar.org", "nature.com"],
      max_results: 10,
    }),
  });

  if (!response.ok) {
    const bodyText = await response.text();
    throw new Error(`Tavily API error: ${response.status} ${bodyText.slice(0, 300)}`);
  }

  const data = (await response.json()) as { results?: TavilyResult[] };
  return (data.results ?? [])
    .filter((result) => typeof result.title === "string" && typeof result.url === "string")
    .map((result) => ({ title: result.title as string, url: result.url as string }));
}

async function synthesizePlan(hypothesis: string, papers: TavilyResult[], env: ServerEnv): Promise<PlanShape> {
  const prompt = `You are a Lab Automation Architect. Return ONLY a valid JSON object and nothing else. Do not wrap the JSON in markdown, backticks, or explanatory text.
Hypothesis: "${hypothesis}"
Evidence: ${JSON.stringify(papers.slice(0, 3))}

JSON structure:
{
  "protocol": [{"title": "string", "detail": "string", "duration": "string", "technique": "string"}],
  "budget": [{"item": "string", "supplier": "string", "cat": "string", "cost": 100}],
  "timeline": [{"week": 1, "task": "string"}]
}`;

  if (env.groqApiKey) {
    return synthesizePlanWithGroq(prompt, env.groqApiKey, env.groqModel);
  }

  return synthesizePlanWithGemini(prompt, env.googleGenerativeAiApiKey!, env.geminiModel);
}

async function synthesizePlanWithGroq(
  prompt: string,
  apiKey: string,
  model?: string,
): Promise<PlanShape> {
  const selectedModel = model || "openai/gpt-oss-20b";

  const response = await fetch(GROQ_RESPONSES_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: selectedModel,
      input: prompt,
      // Reasoning models spend part of this budget on hidden reasoning tokens
      // before emitting the plan, so this needs generous headroom.
      max_output_tokens: 4096,
      temperature: 0.1,
      top_p: 0.9,
      stream: false,
      tool_choice: "none",
      text: { format: { type: "json_object" } },
    }),
  });

  if (!response.ok) {
    const bodyText = await response.text();
    throw new Error(`Groq API error: ${response.status} ${bodyText}`);
  }

  const data = await response.json();

  const rawTexts: string[] = [];
  if (Array.isArray(data.output)) {
    for (const item of data.output) {
      if (Array.isArray(item.content)) {
        for (const content of item.content) {
          if (typeof content?.text === "string" && content.type === "output_text") {
            rawTexts.push(content.text);
          }
        }
      }
    }
  }

  const raw = rawTexts.join("\n").trim();
  if (!raw) {
    if (data.status === "incomplete") {
      const reason = data.incomplete_details?.reason ?? "unknown";
      throw new Error(
        `Groq stopped before emitting a plan (reason: ${reason}). Try raising max_output_tokens.`,
      );
    }
    throw new Error(
      `Groq returned no output text. Response: ${JSON.stringify(data).slice(0, 800)}`,
    );
  }

  const jsonFragment = extractJsonObject(raw);
  if (!jsonFragment) {
    throw new Error(`Groq returned invalid JSON content: ${raw}`);
  }

  let parsed: Partial<PlanShape>;
  try {
    parsed = JSON.parse(jsonFragment) as Partial<PlanShape>;
  } catch {
    throw new Error(`Groq returned malformed JSON content: ${jsonFragment}`);
  }

  return {
    protocol: Array.isArray(parsed.protocol) ? parsed.protocol : [],
    budget: Array.isArray(parsed.budget) ? parsed.budget : [],
    timeline: Array.isArray(parsed.timeline) ? parsed.timeline : [],
  };
}

async function synthesizePlanWithGemini(
  prompt: string,
  apiKey: string,
  model?: string,
): Promise<PlanShape> {
  const selectedModel = model || DEFAULT_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${selectedModel}:generateContent?key=${apiKey}`;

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
    const bodyText = await response.text();
    throw new Error(`Gemini API error: ${response.status} ${bodyText.slice(0, 300)}`);
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) {
    throw new Error("Gemini returned empty content.");
  }

  const jsonFragment = extractJsonObject(raw) ?? raw;
  let parsed: Partial<PlanShape>;
  try {
    parsed = JSON.parse(jsonFragment) as Partial<PlanShape>;
  } catch {
    throw new Error(`Gemini returned malformed JSON content: ${jsonFragment.slice(0, 300)}`);
  }

  return {
    protocol: Array.isArray(parsed.protocol) ? parsed.protocol : [],
    budget: Array.isArray(parsed.budget) ? parsed.budget : [],
    timeline: Array.isArray(parsed.timeline) ? parsed.timeline : [],
  };
}

function calculateNoveltyScore(resultCount: number) {
  const rawScore = 100 - Math.min(80, resultCount * 8);
  return Math.max(20, Math.min(100, Math.round(rawScore)));
}
