import type { EvidencePaper, SourceTier } from "../types/research";

const TIER_RANK: Record<SourceTier, number> = {
  "peer-reviewed": 0,
  preprint: 1,
  repository: 2,
  unindexed: 3,
};

const REPOSITORY_HOSTS = [
  "researchgate.net",
  "academia.edu",
  "zenodo.org",
  "figshare.com",
  "ssrn.com",
];

const PREPRINT_HOSTS = [
  "arxiv.org",
  "biorxiv.org",
  "medrxiv.org",
  "chemrxiv.org",
  "psyarxiv.com",
  "osf.io",
  "preprints.org",
  "authorea.com",
  "techrxiv.org",
];

const PEER_REVIEWED_HOSTS = [
  "pmc.ncbi.nlm.nih.gov",
  "ncbi.nlm.nih.gov",
  "pubmed.ncbi.nlm.nih.gov",
  "doi.org",
  "dx.doi.org",
  "nature.com",
  "science.org",
  "cell.com",
  "pnas.org",
  "plos.org",
  "plosone.org",
  "springer.com",
  "springeropen.com",
  "wiley.com",
  "onlinelibrary.wiley.com",
  "sciencedirect.com",
  "elsevier.com",
  "tandfonline.com",
  "sagepub.com",
  "oup.com",
  "academic.oup.com",
  "acs.org",
  "rsc.org",
  "pubs.rsc.org",
  "iop.org",
  "aip.org",
  "aps.org",
  "ieee.org",
  "ieeexplore.ieee.org",
  "frontiersin.org",
  "mdpi.com",
  "biomedcentral.com",
  "hindawi.com",
  "jamanetwork.com",
  "thelancet.com",
  "nejm.org",
  "bmj.com",
  "cambridge.org",
  "royalsocietypublishing.org",
  "asm.org",
  "plantcell.org",
  "plantphysiol.org",
  "academic.oup.com",
];

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function hostMatches(host: string, list: string[]): boolean {
  return list.some((entry) => host === entry || host.endsWith(`.${entry}`));
}

export function classifySourceTier(url: string): SourceTier {
  const host = hostname(url);
  const path = (() => {
    try {
      return new URL(url).pathname.toLowerCase();
    } catch {
      return "";
    }
  })();

  if (hostMatches(host, REPOSITORY_HOSTS)) return "repository";
  if (hostMatches(host, PREPRINT_HOSTS)) return "preprint";
  if (hostMatches(host, PEER_REVIEWED_HOSTS)) return "peer-reviewed";
  if (/\/pmc\d+/i.test(path) || host.includes("pubmed")) return "peer-reviewed";
  if (path.toLowerCase().includes("pubmedcentral") || url.toLowerCase().includes("pubmedcentral")) {
    return "peer-reviewed";
  }
  if (path.includes("/doi/") || /10\.\d{4,}/.test(url)) return "peer-reviewed";
  return "unindexed";
}

export function sourceTierLabel(tier: SourceTier): string {
  switch (tier) {
    case "peer-reviewed":
      return "peer-reviewed indexed";
    case "preprint":
      return "preprint";
    case "repository":
      return "repository upload";
    default:
      return "unindexed web";
  }
}

export function sortPapersByTier(papers: EvidencePaper[]): EvidencePaper[] {
  return [...papers].sort((a, b) => {
    const rank = TIER_RANK[a.tier] - TIER_RANK[b.tier];
    if (rank !== 0) return rank;
    const scoreA = typeof a.score === "number" ? a.score : 0;
    const scoreB = typeof b.score === "number" ? b.score : 0;
    return scoreB - scoreA;
  });
}
