import type { EvidencePaper, NoveltyLabel, SourceTier } from "../types/research";
import { dedupePapers, type DedupeCandidate } from "./dedupe-papers";
import { literatureNoveltyScore, literatureOverlap } from "./novelty-score";
import { buildNoveltyRationale, noveltyDecision } from "./novelty-verdict";
import { cleanSearchTitle, extractDoi, type RegistryRecord } from "./registry";
import { classifySourceTier, sortPapersByTier } from "./source-tier";

export interface SearchHit {
  title: string;
  url: string;
  content?: string;
  score?: number;
}

export function isIndexedTier(tier: SourceTier): boolean {
  return tier === "peer-reviewed" || tier === "preprint";
}

/** Indexed rows feed the count and the score; everything else is method background. */
export function partitionEvidence(hits: SearchHit[]): {
  indexed: Array<SearchHit & { tier: SourceTier }>;
  methodBackground: EvidencePaper[];
} {
  const labelled = hits.map((hit) => ({ ...hit, tier: classifySourceTier(hit.url) }));
  return {
    indexed: labelled.filter((hit) => isIndexedTier(hit.tier)),
    methodBackground: sortPapersByTier(
      labelled
        .filter((hit) => !isIndexedTier(hit.tier))
        .map(({ title, url, score, tier }) => ({ title, url, score, tier })),
    ),
  };
}

export function withRegistry(
  hit: SearchHit & { tier: SourceTier },
  record: RegistryRecord | undefined,
): DedupeCandidate {
  return {
    title: record?.title || cleanSearchTitle(hit.title) || hit.title,
    url: hit.url,
    score: hit.score,
    tier: hit.tier,
    doi: record?.doi ?? extractDoi(hit.url),
    firstAuthor: record?.firstAuthor,
    year: record?.year,
    relatedDois: record?.relatedDois,
  };
}

export function dedupeIndexed(
  indexed: Array<SearchHit & { tier: SourceTier }>,
  records: Array<RegistryRecord | undefined>,
): EvidencePaper[] {
  return dedupePapers(indexed.map((hit, i) => withRegistry(hit, records[i])));
}

/** Overlap is scored on the deduplicated indexed rows only. */
export function scoreIndexed(
  hypothesis: string,
  papers: EvidencePaper[],
  contentByUrl: Map<string, string>,
): { overlap: number; literature: number } {
  const scoring = papers.map((paper) => ({
    title: paper.title,
    url: paper.url,
    score: paper.score,
    content: contentByUrl.get(paper.url) ?? "",
  }));
  return {
    overlap: literatureOverlap(hypothesis, scoring),
    literature: literatureNoveltyScore(hypothesis, scoring),
  };
}

export function summariseNovelty(papers: EvidencePaper[]): {
  label: NoveltyLabel;
  rule: string;
  rationale: string;
} {
  const decision = noveltyDecision(papers);
  return { ...decision, rationale: buildNoveltyRationale(papers) };
}
