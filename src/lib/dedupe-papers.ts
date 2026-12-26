import type { EvidencePaper } from "../types/research";
import { sortPapersByTier } from "./source-tier";

export type DedupeCandidate = EvidencePaper & {
  /** Preprint/journal DOIs the registry links to this record. */
  relatedDois?: string[];
};

const PREPRINT_SERVERS: Array<[string, string]> = [
  ["biorxiv.org", "bioRxiv"],
  ["medrxiv.org", "medRxiv"],
  ["chemrxiv.org", "ChemRxiv"],
  ["arxiv.org", "arXiv"],
  ["preprints.org", "Preprints.org"],
  ["researchsquare.com", "Research Square"],
];

export function normaliseTitle(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/<[^>]+>/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function normaliseSurname(surname: string): string {
  return normaliseTitle(surname).replace(/\s+/g, "");
}

export function preprintServerName(paper: EvidencePaper): string {
  let host = "";
  try {
    host = new URL(paper.url).hostname.toLowerCase();
  } catch {
    // Fall through to the DOI prefix.
  }
  const named = PREPRINT_SERVERS.find(([domain]) => host === domain || host.endsWith(`.${domain}`));
  if (named) return named[1];
  if (paper.doi?.startsWith("10.1101/")) return "bioRxiv";
  return "a preprint server";
}

/**
 * Enough words that two rows sharing a normalised title are the same work
 * rather than a pair of generic ones ("Methods", "Supplementary material").
 */
const TITLE_ONLY_MIN_WORDS = 8;

function keysFor(paper: DedupeCandidate): string[] {
  const keys: string[] = [];
  if (paper.doi) keys.push(`doi:${paper.doi}`);
  for (const related of paper.relatedDois ?? []) keys.push(`doi:${related}`);
  const title = normaliseTitle(paper.title);
  if (paper.firstAuthor) {
    const surname = normaliseSurname(paper.firstAuthor);
    if (title && surname) keys.push(`title:${title}|${surname}`);
  }
  // Grouping must not depend on the registry answering. Crossref throttles
  // anonymous clients, and a row it refuses arrives with no author to key on,
  // which is what left a preprint sitting beside its journal version on live
  // runs. A long title that normalises identically is enough on its own.
  if (title.split(" ").filter(Boolean).length >= TITLE_ONLY_MIN_WORDS) {
    keys.push(`title:${title}`);
  }
  return keys;
}

function preferred(a: DedupeCandidate, b: DedupeCandidate): DedupeCandidate {
  const peerA = a.tier === "peer-reviewed";
  const peerB = b.tier === "peer-reviewed";
  if (peerA !== peerB) return peerA ? a : b;
  const metaA = Boolean(a.firstAuthor || a.year);
  const metaB = Boolean(b.firstAuthor || b.year);
  if (metaA !== metaB) return metaA ? a : b;
  return (b.score ?? 0) > (a.score ?? 0) ? b : a;
}

/**
 * Collapse versions of one work (preprint + journal, PMC + publisher) on DOI,
 * registry-linked DOIs, or normalised title plus first-author surname. Keeps
 * the peer-reviewed record and notes the preprint server it is also on.
 */
export function dedupePapers(papers: DedupeCandidate[]): EvidencePaper[] {
  const parent = papers.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const owner = new Map<string, number>();

  papers.forEach((paper, i) => {
    for (const key of keysFor(paper)) {
      const seen = owner.get(key);
      if (seen === undefined) owner.set(key, i);
      else parent[find(i)] = find(seen);
    }
  });

  const groups = new Map<number, DedupeCandidate[]>();
  papers.forEach((paper, i) => {
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), paper]);
  });

  const kept = [...groups.values()].map((group) => {
    const keep = group.reduce(preferred);
    const { relatedDois: _related, ...paper } = keep;
    const preprint =
      keep.tier === "peer-reviewed" ? group.find((member) => member.tier === "preprint") : undefined;
    return preprint ? { ...paper, alsoOn: preprintServerName(preprint) } : paper;
  });

  return sortPapersByTier(kept);
}
