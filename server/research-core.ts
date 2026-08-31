import type {
  BudgetItem,
  ProtocolStep,
  ResearchRequest,
  ResearchResponse,
  TimelineTask,
} from "../src/types/research";
import { blendNoveltyScore, literatureNoveltyScore } from "../src/lib/novelty-score";

export type ServerEnv = {
  tavilyApiKey?: string;
  groqApiKey?: string;
  groqModel?: string;
  googleGenerativeAiApiKey?: string;
  geminiModel?: string;
};

type TavilyHit = {
  title?: string;
  url?: string;
  content?: string;
  score?: number;
};

type EvidenceHit = {
  title: string;
  url: string;
  content: string;
  score?: number;
};

type PlanShape = Pick<ResearchResponse, "protocol" | "budget" | "timeline" | "rationale"> & {
  judgedScore?: number;
  directPriors?: number;
};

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
  const literature = literatureNoveltyScore(request.hypothesis, papers);
  const plan = await synthesizePlan(request.hypothesis, papers, env);
  const score = blendNoveltyScore({
    literature,
    judged: plan.judgedScore,
    directPriors: plan.directPriors,
  });

  return {
    score,
    rationale: plan.rationale,
    papers: papers.map(({ title, url, score: paperScore }) => ({
      title,
      url,
      score: paperScore,
    })),
    protocol: plan.protocol,
    budget: plan.budget,
    timeline: plan.timeline,
  };
}

async function searchTavily(hypothesis: string, apiKey: string): Promise<EvidenceHit[]> {
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      query: hypothesis,
      search_depth: "advanced",
      max_results: 8,
    }),
  });

  if (!response.ok) {
    const bodyText = await response.text();
    throw new Error(`Tavily API error: ${response.status} ${bodyText.slice(0, 300)}`);
  }

  const data = (await response.json()) as { results?: TavilyHit[] };
  return (data.results ?? [])
    .filter((result) => typeof result.title === "string" && typeof result.url === "string")
    .map((result) => ({
      title: result.title as string,
      url: result.url as string,
      content: typeof result.content === "string" ? result.content.slice(0, 400) : "",
      score: typeof result.score === "number" ? result.score : undefined,
    }));
}

function buildSynthesisPrompt(hypothesis: string, papers: EvidenceHit[]): string {
  const evidence = papers.slice(0, 5).map((paper, index) => ({
    n: index + 1,
    title: paper.title,
    relevance: paper.score != null ? Number(paper.score.toFixed(2)) : undefined,
    snippet: paper.content.slice(0, 140),
  }));

  return `Score this research claim and write a complete experimental campaign. Return ONLY JSON.

Hypothesis: ${JSON.stringify(hypothesis)}
Literature: ${JSON.stringify(evidence)}

novelty.score scores THIS claim (intervention + system + endpoint), not the field. Reviews and encyclopedias are not direct prior art. directPriors = how many listed papers already tested this same claim. 80-95 untested; 55-79 related but untested variant; 30-54 close published variants; 5-29 already demonstrated.

protocol MUST be an array of 6 to 8 sequential lab steps (prep, intervention, controls, measurement, analysis, validation). Never one combined step. Each title must name the actual procedure for THIS experiment (not generic labels like "Apply the intervention"). Each step: title, 1-2 sentence detail, duration, technique. budget: 5-8 GBP integer line items. timeline: 6-10 weekly tasks.

{
  "novelty": {"score": 72, "directPriors": 1, "rationale": "What exists vs what this claim still tests."},
  "protocol": [
    {"title": "specific prep step", "detail": "...", "duration": "3 days", "technique": "..."},
    {"title": "specific intervention step", "detail": "...", "duration": "1 week", "technique": "..."},
    {"title": "specific control step", "detail": "...", "duration": "1 week", "technique": "..."},
    {"title": "specific measurement step", "detail": "...", "duration": "4 days", "technique": "..."},
    {"title": "specific analysis step", "detail": "...", "duration": "3 days", "technique": "..."},
    {"title": "specific validation step", "detail": "...", "duration": "1 week", "technique": "..."}
  ],
  "budget": [{"item": "string", "supplier": "string", "cat": "string", "cost": 100}],
  "timeline": [{"week": 1, "task": "string"}]
}`;
}

async function synthesizePlan(hypothesis: string, papers: EvidenceHit[], env: ServerEnv): Promise<PlanShape> {
  const prompt = buildSynthesisPrompt(hypothesis, papers);

  if (env.groqApiKey) {
    return synthesizePlanWithGroq(prompt, env.groqApiKey, env.groqModel);
  }

  return synthesizePlanWithGemini(prompt, env.googleGenerativeAiApiKey!, env.geminiModel);
}

function asArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (Array.isArray(record.steps)) return record.steps;
    if (Array.isArray(record.items)) return record.items;
    if (record.title || record.item || record.task) return [record];
  }
  return [];
}

function normalizeProtocol(raw: unknown): ProtocolStep[] {
  return asArray(raw)
    .map((step) => {
      if (typeof step === "string") {
        const title = step.trim();
        return title
          ? { title, detail: title, duration: "1 week", technique: "standard lab practice" }
          : null;
      }
      if (!step || typeof step !== "object") return null;
      const record = step as Record<string, unknown>;
      const title = String(record.title ?? record.step ?? record.name ?? "").trim();
      if (!title) return null;
      return {
        title,
        detail: String(record.detail ?? record.description ?? record.method ?? "").trim() || title,
        duration: String(record.duration ?? record.time ?? "").trim() || "1 week",
        technique: String(record.technique ?? record.method ?? "").trim() || "standard lab practice",
      };
    })
    .filter((step): step is ProtocolStep => step !== null);
}

function normalizeBudget(raw: unknown): BudgetItem[] {
  return asArray(raw)
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const name = String(record.item ?? record.name ?? "").trim();
      if (!name) return null;
      const cost = Number(record.cost);
      return {
        item: name,
        supplier: String(record.supplier ?? record.vendor ?? "Specialist supplier").trim() || "Specialist supplier",
        cat: String(record.cat ?? record.category ?? "Consumables").trim() || "Consumables",
        cost: Number.isFinite(cost) ? Math.round(cost) : 0,
      };
    })
    .filter((item): item is BudgetItem => item !== null);
}

function normalizeTimeline(raw: unknown): TimelineTask[] {
  return asArray(raw)
    .map((item, index) => {
      if (typeof item === "string") {
        return { week: index + 1, task: item.trim() };
      }
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const task = String(record.task ?? record.title ?? "").trim();
      if (!task) return null;
      const week = Number(record.week);
      return { week: Number.isFinite(week) && week > 0 ? week : index + 1, task };
    })
    .filter((item): item is TimelineTask => item !== null);
}

function parsePlan(raw: string): PlanShape {
  const jsonFragment = extractJsonObject(raw);
  if (!jsonFragment) {
    throw new Error(`Model returned invalid JSON content: ${raw.slice(0, 400)}`);
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonFragment) as Record<string, unknown>;
  } catch {
    throw new Error(`Model returned malformed JSON content: ${jsonFragment.slice(0, 400)}`);
  }

  const novelty =
    parsed.novelty && typeof parsed.novelty === "object"
      ? (parsed.novelty as Record<string, unknown>)
      : {};

  const judged = Number(novelty.score ?? parsed.score);
  const direct = Number(novelty.directPriors ?? parsed.directPriors);
  const rationale = String(novelty.rationale ?? parsed.rationale ?? "").trim();

  return {
    judgedScore: Number.isFinite(judged) ? judged : undefined,
    directPriors: Number.isFinite(direct) ? direct : undefined,
    rationale: rationale || undefined,
    protocol: normalizeProtocol(parsed.protocol),
    budget: normalizeBudget(parsed.budget),
    timeline: normalizeTimeline(parsed.timeline),
  };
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
      max_output_tokens: 3500,
      temperature: 0.2,
      top_p: 0.9,
      stream: false,
      tool_choice: "none",
      reasoning: { effort: "low" },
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

  return parsePlan(raw);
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
        temperature: 0.2,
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

  return parsePlan(raw);
}
