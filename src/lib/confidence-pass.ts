import type { ProtocolStep, StepConfidence } from "../types/research";

export function buildConfidencePrompt(hypothesis: string, protocol: ProtocolStep[]): string {
  const steps = protocol.map((step, i) => ({
    n: i + 1,
    title: step.title,
    detail: step.detail.slice(0, 180),
    duration: step.duration,
    technique: step.technique,
  }));

  return `Assign confidence to an already-written protocol. Return ONLY JSON.
Hypothesis: ${JSON.stringify(hypothesis)}
Steps: ${JSON.stringify(steps)}

Rules:
- HIGH: routine published technique a competent lab can run from a methods paper.
- LOW: the step the result most depends on, OR any step whose stated duration/feasibility is doubtful (organism generation time, field seasons, unpublished methods).
- MEDIUM: adapted from related methods, neither routine nor the hinge.
- You MUST assign at least one LOW. All-MEDIUM is a failed assignment.
- hingeStep: title of the step the result most depends on.
- weakestDuration: title of the step whose stated duration is least defensible.

{"hingeStep":"...","weakestDuration":"...","steps":[{"title":"...","confidence":"high","reason":"routine published technique"}]}`;
}

export function parseConfidenceAssignment(
  raw: Record<string, unknown>,
  protocol: ProtocolStep[],
): ProtocolStep[] {
  const rows = Array.isArray(raw.steps) ? raw.steps : [];
  const hinge = String(raw.hingeStep ?? "").trim();
  const weakest = String(raw.weakestDuration ?? "").trim();

  const byTitle = new Map<string, { confidence: StepConfidence; reason: string }>();
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const record = row as Record<string, unknown>;
    const title = String(record.title ?? "").trim();
    const level = String(record.confidence ?? "").toLowerCase();
    const confidence: StepConfidence =
      level === "high" || level === "medium" || level === "low" ? level : "medium";
    const reason = String(record.reason ?? record.confidenceReason ?? "").trim();
    if (title) byTitle.set(title.toLowerCase(), { confidence, reason });
  }

  return protocol.map((step) => {
    const assigned =
      byTitle.get(step.title.toLowerCase()) ||
      [...byTitle.entries()].find(([title]) => step.title.toLowerCase().includes(title) || title.includes(step.title.toLowerCase()))?.[1];
    if (!assigned) return step;
    const forcedLow =
      (hinge && step.title.toLowerCase() === hinge.toLowerCase()) ||
      (weakest && step.title.toLowerCase() === weakest.toLowerCase());
    return {
      ...step,
      confidence: forcedLow ? "low" : assigned.confidence,
      confidenceReason:
        assigned.reason ||
        (forcedLow
          ? "Hinge step or least-defensible duration."
          : `Model rated this ${assigned.confidence}.`),
    };
  });
}
