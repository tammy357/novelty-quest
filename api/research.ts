import { buildResearchBundle } from "../server/research-core";
import type { ResearchRequest } from "../src/types/research";

type VercelRequest = {
  method?: string;
  body?: unknown;
};

type VercelResponse = {
  status: (code: number) => VercelResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string[]) => void;
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Access-Control-Allow-Methods", ["POST", "OPTIONS"]);

  if (req.method === "OPTIONS") {
    return res.status(200).json({ ok: true });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const payload = (req.body ?? {}) as ResearchRequest;
    const result = await buildResearchBundle(payload, {
      tavilyApiKey: process.env.TAVILY_API_KEY,
      groqApiKey: process.env.GROQ_API_KEY,
      groqModel: process.env.GROQ_MODEL,
      googleGenerativeAiApiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
      geminiModel: process.env.GEMINI_MODEL,
    });

    return res.status(200).json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown server error";
    return res.status(500).json({ error: message });
  }
}
