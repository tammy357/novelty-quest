import { buildResearchBundle } from "../../../server/research-core";
import type { ResearchRequest } from "../../../src/types/research";

type NetlifyEvent = {
  httpMethod: string;
  body: string | null;
};

type NetlifyResponse = {
  statusCode: number;
  body: string;
  headers?: Record<string, string>;
};

export async function handler(event: NetlifyEvent): Promise<NetlifyResponse> {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: "Method not allowed" }),
    };
  }

  try {
    const payload = (event.body ? JSON.parse(event.body) : {}) as ResearchRequest;
    const result = await buildResearchBundle(payload, {
      tavilyApiKey: process.env.TAVILY_API_KEY,
      groqApiKey: process.env.GROQ_API_KEY,
      groqModel: process.env.GROQ_MODEL,
      googleGenerativeAiApiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
      geminiModel: process.env.GEMINI_MODEL,
    });

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(result),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown server error";
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: message }),
    };
  }
}
