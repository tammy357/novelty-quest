// src/lib/planner.ts

const GEMINI_KEY = import.meta.env.VITE_GOOGLE_GENERATIVE_AI_API_KEY;

// Updated for April 2026: 1.5 and 2.0 models are retired.
// Use 'gemini-2.5-flash' for stable production or 'gemini-3.1-flash-lite-preview' for speed.
const MODEL_ID = import.meta.env.VITE_GEMINI_MODEL || "gemini-2.5-flash";

export async function synthesizePlan(hypothesis: string, researchPapers: any[]) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_ID}:generateContent?key=${GEMINI_KEY}`;

  const prompt = `You are a Lab Automation Architect. Return ONLY a valid JSON object.
  Hypothesis: "${hypothesis}"
  Data: ${JSON.stringify(researchPapers.slice(0, 3))}

  JSON structure:
  {
    "protocol": [{"title": "string", "detail": "string", "duration": "string", "technique": "string"}],
    "budget": [{"item": "string", "supplier": "string", "cat": "string", "cost": 100}],
    "timeline": [{"week": 1, "task": "string"}]
  }`;

  try {
    if (!GEMINI_KEY) throw new Error("API Key missing in .env (VITE_GOOGLE_GENERATIVE_AI_API_KEY)");

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json"
        }
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error("Gemini API Error:", errorData);
      
      if (response.status === 404) {
        throw new Error(`Model '${MODEL_ID}' is retired or invalid. Use 'gemini-2.5-flash'.`);
      }
      throw new Error(errorData.error?.message || `API Error ${response.status}`);
    }

    const data = await response.json();
    const rawText = data.candidates[0].content.parts[0].text;
    return JSON.parse(rawText);

  } catch (error) {
    console.error("Synthesize Error:", error);
    return { 
      protocol: [{ 
        title: "Model Update Required", 
        detail: error instanceof Error ? error.message : "Connection failed.", 
        duration: "0h", 
        technique: "Maintenance" 
      }], 
      budget: [], 
      timeline: [] 
    };
  }
}