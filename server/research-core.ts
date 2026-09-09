import type {
  BudgetItem,
  FailureMode,
  ProtocolStep,
  ResearchRequest,
  ResearchResponse,
} from "../src/types/research";
import {
  applyCatalogueMatch,
  catalogueSearchQuery,
  fillImpliedBudgetItems,
  matchCatalogueHit,
  pickCatalogueTargets,
} from "../src/lib/catalogue";
import { detectGovernance } from "../src/lib/governance";
import {
  blendNoveltyScore,
  literatureNoveltyScore,
  literatureOverlap,
  noveltyLabel,
} from "../src/lib/novelty-score";
import {
  SCORE_ASSUMPTION,
  coerceProvenance,
  estimated,
  normalizeConfidence,
  normalizeFailure,
  normalizeQuantity,
  sanitizeBudgetItem,
} from "../src/lib/provenance";
import { fetchProductPageText, parseProductPage } from "../src/lib/product-extract";
import { deriveRoadmap, markCriticalPath, roadmapLeadFromBudget } from "../src/lib/roadmap";
import { classifySourceTier, sortPapersByTier } from "../src/lib/source-tier";
import { buildSynthesisPrompt } from "../src/lib/synthesis-prompt";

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

type PlanShape = Pick<ResearchResponse, "protocol" | "budget" | "rationale" | "failures"> & {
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
  const allowedUrls = new Set(papers.map((paper) => paper.url));
  const overlap = literatureOverlap(request.hypothesis, papers);
  const literature = literatureNoveltyScore(request.hypothesis, papers);
  const plan = await synthesizePlan(request.hypothesis, papers, env, allowedUrls);
  const score = blendNoveltyScore({
    literature,
    judged: plan.judgedScore,
    directPriors: plan.directPriors,
  });

  const quantities = plan.protocol.flatMap((step) => step.quantities.map((quantity) => quantity.label));
  let budget = fillImpliedBudgetItems(quantities, plan.budget);
  budget = await resolveHighestCostCatalogue(budget, env.tavilyApiKey, allowedUrls);
  budget = markCriticalPath(budget);

  const protocol = plan.protocol;
  const lead = roadmapLeadFromBudget(budget);
  const roadmap = deriveRoadmap(protocol, lead);
  const governance = detectGovernance(request.hypothesis, protocol);
  const labelledPapers = sortPapersByTier(
    papers.map(({ title, url, score: paperScore }) => ({
      title,
      url,
      score: paperScore,
      tier: classifySourceTier(url),
    })),
  );

  return {
    score,
    noveltyLabel: noveltyLabel(overlap, plan.directPriors ?? 0),
    overlap: Number(overlap.toFixed(2)),
    rationale: plan.rationale,
    scoreProvenance: estimated(SCORE_ASSUMPTION),
    papers: labelledPapers,
    protocol,
    governance,
    failures: plan.failures,
    budget,
    timeline: roadmap.tasks,
    roadmapSlack: roadmap.slackAssumption,
    roadmapHandsOn: roadmap.handsOn,
    roadmapCalendar: roadmap.calendar,
  };
}

async function resolveHighestCostCatalogue(
  budget: BudgetItem[],
  apiKey: string,
  allowedUrls: Set<string>,
): Promise<BudgetItem[]> {
  const targets = pickCatalogueTargets(budget, 6);
  let current = [...budget];

  for (const target of targets) {
    const index = current.findIndex(
      (item) => item.item === target.item && item.cat === target.cat && item.cost === target.cost,
    );
    if (index < 0) continue;
    try {
      const hits = await searchTavily(catalogueSearchQuery(target.item), apiKey, 5);
      const match = matchCatalogueHit(hits, target.item);
      if (!match) continue;
      allowedUrls.add(match.url);
      const page = await fetchProductPageText(match.url, apiKey);
      const text = page || match.snippet;
      const extract = text ? parseProductPage(text) : undefined;
      current[index] = applyCatalogueMatch(current[index], match, extract);
    } catch {
      continue;
    }
  }

  return current;
}

async function searchTavily(query: string, apiKey: string, maxResults = 8): Promise<EvidenceHit[]> {
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      query,
      search_depth: "advanced",
      max_results: maxResults,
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

function synthesizePromptPapers(papers: EvidenceHit[]) {
  return papers.map((paper) => ({
    title: paper.title,
    url: paper.url,
    snippet: paper.content,
    relevance: paper.score != null ? Number(paper.score.toFixed(2)) : undefined,
  }));
}

async function synthesizePlan(
  hypothesis: string,
  papers: EvidenceHit[],
  env: ServerEnv,
  allowedUrls: Set<string>,
): Promise<PlanShape> {
  const prompt = buildSynthesisPrompt(hypothesis, synthesizePromptPapers(papers));

  if (env.groqApiKey) {
    return synthesizePlanWithGroq(prompt, env.groqApiKey, env.groqModel, allowedUrls);
  }

  return synthesizePlanWithGemini(prompt, env.googleGenerativeAiApiKey!, env.geminiModel, allowedUrls);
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

function normalizeProtocol(raw: unknown, allowedUrls: Set<string>): ProtocolStep[] {
  return asArray(raw)
    .map((step) => {
      if (typeof step === "string") {
        const title = step.trim();
        return title
          ? {
              title,
              detail: title,
              duration: "1 week",
              durationProvenance: estimated("Defaulted to one week because no duration was given."),
              technique: "unspecified",
              confidence: "medium" as const,
              confidenceReason: "Confidence was not stated; treat the step as unverified.",
              quantities: [],
            }
          : null;
      }
      if (!step || typeof step !== "object") return null;
      const record = step as Record<string, unknown>;
      const title = String(record.title ?? record.step ?? record.name ?? "").trim();
      if (!title) return null;
      const { confidence, confidenceReason } = normalizeConfidence(
        record.confidence,
        record.confidenceReason ?? record.reason,
      );
      return {
        title,
        detail: String(record.detail ?? record.description ?? record.method ?? "").trim() || title,
        duration: String(record.duration ?? record.time ?? "").trim() || "1 week",
        durationProvenance: coerceProvenance(record.durationProvenance ?? record.provenance, allowedUrls),
        technique: String(record.technique ?? record.method ?? "").trim() || "unspecified",
        confidence,
        confidenceReason,
        quantities: asArray(record.quantities ?? record.reagents)
          .map((quantity) => normalizeQuantity(quantity, allowedUrls))
          .filter((quantity): quantity is NonNullable<typeof quantity> => quantity !== null),
      };
    })
    .filter((step): step is ProtocolStep => step !== null);
}

function normalizeBudget(raw: unknown, allowedUrls: Set<string>): BudgetItem[] {
  return asArray(raw)
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const name = String(record.item ?? record.name ?? "").trim();
      if (!name) return null;
      return sanitizeBudgetItem(
        name,
        String(record.supplier ?? record.vendor ?? ""),
        String(record.cat ?? record.category ?? "Consumables"),
        Number(record.cost),
        record.provenance,
        allowedUrls,
      );
    })
    .filter((item): item is BudgetItem => item !== null);
}

function parsePlan(raw: string, allowedUrls: Set<string>): PlanShape {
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
  const protocol = normalizeProtocol(parsed.protocol, allowedUrls);
  const stepTitles = protocol.map((step) => step.title);
  const failures = asArray(parsed.failures ?? parsed.failureModes)
    .map((failure) => normalizeFailure(failure, stepTitles))
    .filter((failure): failure is FailureMode => failure !== null);

  return {
    judgedScore: Number.isFinite(judged) ? judged : undefined,
    directPriors: Number.isFinite(direct) ? direct : undefined,
    rationale: rationale || undefined,
    protocol,
    failures,
    budget: normalizeBudget(parsed.budget, allowedUrls),
  };
}

async function synthesizePlanWithGroq(
  prompt: string,
  apiKey: string,
  model: string | undefined,
  allowedUrls: Set<string>,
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

  return parsePlan(raw, allowedUrls);
}

async function synthesizePlanWithGemini(
  prompt: string,
  apiKey: string,
  model: string | undefined,
  allowedUrls: Set<string>,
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

  return parsePlan(raw, allowedUrls);
}
