import type { EvidencePaper, NoveltyLabel } from "../types/research";

export type OverlapDimension = "intervention" | "system" | "endpoint";

const DIMENSIONS: OverlapDimension[] = ["intervention", "system", "endpoint"];

/**
 * §02 text may never claim what a paper found, measured, concluded, or failed
 * to test. Match it against template text only: registry titles are quoted
 * data and may legitimately contain these words.
 */
export const FINDING_CLAIM =
  /\b(reports?|found|shows?|demonstrates?|concludes?|observed|(did|does) not test)\b/i;

export function containsFindingClaim(text: string): boolean {
  return FINDING_CLAIM.test(text);
}

const VERDICT_BY_MATCHES: Record<0 | 1 | 2 | 3, NoveltyLabel> = {
  3: "Prior art exists",
  2: "Close prior art exists",
  1: "Adjacent work exists",
  0: "No overlapping work retrieved",
};

export function matchedDimensions(paper: EvidencePaper): OverlapDimension[] {
  return DIMENSIONS.filter((dimension) =>
    dimension === "intervention"
      ? paper.sameIntervention === true
      : dimension === "system"
        ? paper.sameSystem === true
        : paper.sameEndpoint === true,
  );
}

export function matchCount(paper: EvidencePaper): 0 | 1 | 2 | 3 {
  return matchedDimensions(paper).length as 0 | 1 | 2 | 3;
}

/** First row with the most matched dimensions; ties keep list (tier) order. */
export function closestPaper(papers: EvidencePaper[]): EvidencePaper | undefined {
  let best: EvidencePaper | undefined;
  for (const paper of papers) {
    const count = matchCount(paper);
    if (count > 0 && (!best || count > matchCount(best))) best = paper;
  }
  return best;
}

/** The single §02 verdict. Badge and rationale both use this exact string. */
export function deriveNoveltyVerdict(papers: EvidencePaper[]): NoveltyLabel {
  const closest = closestPaper(papers);
  return VERDICT_BY_MATCHES[closest ? matchCount(closest) : 0];
}

export function noveltyDecision(papers: EvidencePaper[]): { label: NoveltyLabel; rule: string } {
  const closest = closestPaper(papers);
  const best = closest ? matchCount(closest) : 0;
  return {
    label: VERDICT_BY_MATCHES[best],
    rule:
      best === 0
        ? "all indexed rows 0 of 3 (intervention, system, endpoint)"
        : `highest indexed row ${best} of 3 (intervention, system, endpoint)`,
  };
}

/** "intervention yes · system no · endpoint no", or undefined when the row was not judged. */
export function tagSummary(paper: EvidencePaper): string | undefined {
  if (!paper.priorVerdict) return undefined;
  const matched = matchedDimensions(paper);
  return DIMENSIONS.map((dimension) => `${dimension} ${matched.includes(dimension) ? "yes" : "no"}`).join(" · ");
}

/** "Lampinen 2026 · also on bioRxiv": registry byline plus dedup note. */
export function registryByline(paper: EvidencePaper): string {
  const byline = [paper.firstAuthor, paper.year].filter((part) => part != null && part !== "").join(" ");
  return [byline, paper.alsoOn ? `also on ${paper.alsoOn}` : ""].filter(Boolean).join(" · ");
}

function joinDimensions(dimensions: OverlapDimension[]): string {
  if (dimensions.length <= 1) return dimensions.join("");
  return `${dimensions.slice(0, -1).join(", ")} and ${dimensions[dimensions.length - 1]}`;
}

function citation(paper: EvidencePaper): string {
  const title = paper.title.trim().replace(/\.+$/, "");
  const byline = [paper.firstAuthor, paper.year].filter((part) => part != null && part !== "").join(" ");
  return byline ? `${title} (${byline})` : title;
}

const REGISTRY_PLACEHOLDER = "{title} ({first_author} {year})";

/**
 * Template-only rationale: counts, the verdict, which dimensions matched, and
 * registry title / author / year. Nothing about what any paper found.
 */
export function buildNoveltyRationale(papers: EvidencePaper[]): string {
  return composeRationale(papers, citation);
}

/** The rationale with registry fields left as placeholders; the only text the guard judges. */
export function rationaleTemplateText(papers: EvidencePaper[]): string {
  return composeRationale(papers, () => REGISTRY_PLACEHOLDER);
}

export function rationaleHasFindingClaim(papers: EvidencePaper[]): boolean {
  return containsFindingClaim(rationaleTemplateText(papers));
}

function composeRationale(papers: EvidencePaper[], cite: (paper: EvidencePaper) => string): string {
  const verdict = deriveNoveltyVerdict(papers);
  const overlapping = papers.filter((paper) => matchCount(paper) > 0);
  const n = overlapping.length;
  const parts = [
    `${verdict}.`,
    `${n} indexed source${n === 1 ? "" : "s"} share${n === 1 ? "s" : ""} at least one of intervention, system or endpoint with this hypothesis.`,
  ];

  const closest = closestPaper(papers);
  if (closest) {
    const matched = matchedDimensions(closest);
    const unmatched = DIMENSIONS.filter((dimension) => !matched.includes(dimension));
    parts.push(
      unmatched.length > 0
        ? `The closest is ${cite(closest)}, which shares ${joinDimensions(matched)} but not ${joinDimensions(unmatched)}.`
        : `The closest is ${cite(closest)}, which shares ${joinDimensions(matched)}.`,
    );
  }

  if (verdict !== "Prior art exists") {
    parts.push("No retrieved source was verified as testing all three.");
  }

  return parts.join(" ");
}
