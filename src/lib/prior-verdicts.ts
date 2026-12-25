import type { EvidencePaper } from "../types/research";

export interface PaperPriorVerdict {
  url: string;
  title: string;
  sameIntervention: boolean;
  sameSystem: boolean;
  sameEndpoint: boolean;
  reason?: string;
}

export function isExactPrior(verdict: PaperPriorVerdict): boolean {
  return verdict.sameIntervention && verdict.sameSystem && verdict.sameEndpoint;
}

export function isPartialPrior(verdict: PaperPriorVerdict): boolean {
  return !isExactPrior(verdict) && (verdict.sameIntervention || verdict.sameSystem || verdict.sameEndpoint);
}

export const MAX_JUDGED = 8;

export function buildPriorVerdictPrompt(
  hypothesis: string,
  papers: Array<{ title: string; url: string; snippet: string }>,
): string {
  const listed = papers.slice(0, MAX_JUDGED).map((paper, i) => ({
    n: i + 1,
    title: paper.title,
    url: paper.url,
    snippet: paper.snippet.slice(0, 180),
  }));

  return `For each paper, answer yes/no: does it already test THIS claim's intervention, biological/material system, AND endpoint? Not a similarity score.
Hypothesis: ${JSON.stringify(hypothesis)}
Papers: ${JSON.stringify(listed)}
Reviews and encyclopedias are not a direct test. Knockout is not the same intervention as CRISPRa/dCas9-p300. A different gene is not the same intervention.
Return ONLY JSON:
{"verdicts":[{"url":"...","sameIntervention":false,"sameSystem":true,"sameEndpoint":false,"reason":"one line"}]}`;
}

export function parsePriorVerdicts(
  raw: Record<string, unknown>,
  papers: EvidencePaper[],
): PaperPriorVerdict[] {
  const rows = Array.isArray(raw.verdicts) ? raw.verdicts : Array.isArray(raw.papers) ? raw.papers : [];
  return papers.map((paper) => {
    const row = rows.find((entry) => {
      if (!entry || typeof entry !== "object") return false;
      const record = entry as Record<string, unknown>;
      const url = String(record.url ?? "").trim();
      const title = String(record.title ?? "").trim().toLowerCase();
      return url === paper.url || (title && paper.title.toLowerCase() === title);
    }) as Record<string, unknown> | undefined;
    const flag = (key: string) => {
      const value = row?.[key];
      if (typeof value === "boolean") return value;
      const text = String(value ?? "").toLowerCase();
      return text === "yes" || text === "true";
    };
    return {
      url: paper.url,
      title: paper.title,
      sameIntervention: flag("sameIntervention"),
      sameSystem: flag("sameSystem"),
      sameEndpoint: flag("sameEndpoint"),
      reason: String(row?.reason ?? "").trim() || undefined,
    };
  });
}

export function attachVerdicts(papers: EvidencePaper[], verdicts: PaperPriorVerdict[]): EvidencePaper[] {
  const byUrl = new Map(verdicts.map((verdict) => [verdict.url, verdict]));
  return papers.map((paper) => {
    const verdict = byUrl.get(paper.url);
    if (!verdict) return paper;
    const exact = isExactPrior(verdict);
    const partial = isPartialPrior(verdict);
    return {
      ...paper,
      sameIntervention: verdict.sameIntervention,
      sameSystem: verdict.sameSystem,
      sameEndpoint: verdict.sameEndpoint,
      priorVerdict: exact ? "exact" : partial ? "partial" : "no",
    };
  });
}
