import type { NoveltyLabel } from "../types/research";

export interface ScoredPaper {
  title: string;
  url?: string;
  content?: string;
  /** Tavily relevance in [0, 1] when provided. */
  score?: number;
}

/** Overlap at or above this is treated as an exact prior test of the claim. */
export const EXACT_MATCH_OVERLAP = 0.4;
/** Overlap at or above this (but below exact) is similar work. */
export const SIMILAR_WORK_OVERLAP = 0.3;

const STOPWORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "of",
  "to",
  "in",
  "for",
  "with",
  "by",
  "as",
  "at",
  "on",
  "is",
  "are",
  "was",
  "be",
  "will",
  "from",
  "that",
  "this",
  "than",
  "into",
  "via",
  "using",
  "used",
  "over",
  "under",
  "between",
  "its",
  "their",
  "least",
  "more",
  "increase",
  "increases",
  "decreased",
  "percentage",
  "points",
]);

export function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 50;
  return Math.max(5, Math.min(95, Math.round(value)));
}

export function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .split(/\s+/)
      .filter((token) => token.length > 2 && !STOPWORDS.has(token)),
  );
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  return intersection / (a.size + b.size - intersection);
}

/**
 * Claim-to-literature closeness in [0, 1]: 0.7 × strongest hit + 0.3 × mean of
 * the top three. Each hit is 0.65 × engine score + 0.35 × Jaccard of tokens.
 */
export function literatureOverlap(hypothesis: string, papers: ScoredPaper[]): number {
  if (!hypothesis.trim() || papers.length === 0) return 0;

  const hypTokens = tokenize(hypothesis);
  const closeness = papers.map((paper) => {
    const lexical = jaccard(hypTokens, tokenize(`${paper.title} ${paper.content ?? ""}`));
    const engine =
      typeof paper.score === "number" && Number.isFinite(paper.score)
        ? Math.min(1, Math.max(0, paper.score))
        : lexical;
    return 0.65 * engine + 0.35 * lexical;
  });

  closeness.sort((a, b) => b - a);
  const top = closeness.slice(0, Math.min(3, closeness.length));
  const strongest = top[0] ?? 0;
  const mean = top.reduce((sum, value) => sum + value, 0) / top.length;
  return Math.min(1, Math.max(0, 0.7 * strongest + 0.3 * mean));
}

/**
 * Novelty from *how closely* retrieved papers match the claim — not from how
 * many hits came back. Search APIs pad to max_results for almost any scientific
 * sentence, so a count-based formula collapses every inquiry to the same floor.
 */
export function literatureNoveltyScore(hypothesis: string, papers: ScoredPaper[]): number {
  if (!hypothesis.trim()) return 0;
  if (papers.length === 0) return 90;
  return clampScore(96 - literatureOverlap(hypothesis, papers) * 100);
}

/**
 * Three-state label. Exact match is gated on per-paper verification: at least
 * one paper must test the same intervention, system, and endpoint.
 */
export function noveltyDecision(options: {
  overlap: number;
  exactPapers: number;
  partialPapers?: number;
}): { label: NoveltyLabel; rule: string } {
  const overlap = Number.isFinite(options.overlap) ? options.overlap : 0;
  const exactPapers = Math.max(0, options.exactPapers);
  const partialPapers = Math.max(0, options.partialPapers ?? 0);

  if (exactPapers >= 1 && overlap >= EXACT_MATCH_OVERLAP) {
    return {
      label: "exact match",
      rule: "overlap ≥ 0.40 and ≥1 paper verified as the same intervention, system, and endpoint",
    };
  }
  if (exactPapers >= 1) {
    return {
      label: "exact match",
      rule: "≥1 paper verified as testing the same intervention, system, and endpoint",
    };
  }
  if (overlap >= EXACT_MATCH_OVERLAP) {
    return {
      label: "similar work exists",
      rule: "overlap ≥ 0.40 but no retrieved paper verified as the same intervention, system, and endpoint (exact match gated)",
    };
  }
  if (overlap >= SIMILAR_WORK_OVERLAP && partialPapers >= 1) {
    return {
      label: "similar work exists",
      rule: "overlap ≥ 0.30 or ≥1 paper shares intervention, system, or endpoint",
    };
  }
  if (overlap >= SIMILAR_WORK_OVERLAP) {
    return { label: "similar work exists", rule: "overlap ≥ 0.30" };
  }
  if (partialPapers >= 1) {
    return {
      label: "similar work exists",
      rule: "≥1 paper shares intervention, system, or endpoint",
    };
  }
  return { label: "not found", rule: "no verified exact paper and overlap < 0.30" };
}

/**
 * @deprecated Prefer noveltyDecision with per-paper verification counts.
 */
export function noveltyLabel(overlap: number, directPriors = 0): NoveltyLabel {
  const priors = Number.isFinite(directPriors) ? Math.max(0, directPriors) : 0;
  return noveltyDecision({
    overlap,
    exactPapers: priors >= 2 ? priors : 0,
    partialPapers: priors === 1 ? 1 : 0,
  }).label;
}

/**
 * Combine search-engine overlap with a model judgment of whether those papers
 * actually test this intervention, system, and endpoint.
 *
 * `directPriors` is the number of retrieved papers that already ran the claim
 * (0 = untested, 5+ = well covered). When the model is missing, literature
 * overlap stands alone so scores still vary across hypotheses.
 */
export function blendNoveltyScore(options: {
  literature: number;
  judged?: number;
  directPriors?: number;
}): number {
  const literature = clampScore(options.literature);

  const fromDirect =
    typeof options.directPriors === "number" && Number.isFinite(options.directPriors)
      ? clampScore(90 - Math.max(0, options.directPriors) * 16)
      : null;

  const judged =
    typeof options.judged === "number" && Number.isFinite(options.judged)
      ? clampScore(options.judged)
      : null;

  if (fromDirect == null && judged == null) return literature;

  const model = fromDirect ?? judged!;
  // Search overlap is the empirical anchor; the model may move it when the
  // papers are same-field reviews rather than direct tests of this claim.
  return clampScore(0.55 * literature + 0.45 * model);
}
