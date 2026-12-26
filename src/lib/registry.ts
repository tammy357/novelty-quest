import { jaccard, tokenize } from "./novelty-score";

export interface RegistryRecord {
  doi: string;
  title?: string;
  firstAuthor?: string;
  year?: number;
  isPreprint: boolean;
  /** DOIs of the preprint or journal version of the same work, per the registry. */
  relatedDois: string[];
}

const CROSSREF = "https://api.crossref.org/works";
const CROSSREF_FIELDS = "DOI,title,author,issued,published,type,relation";
const TITLE_MATCH = 0.8;

export function normaliseDoi(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//, "")
    .replace(/^doi:/, "");
}

/**
 * Preprint-server DOIs are dated: 10.1101/2025.06.01.657000 under bioRxiv's
 * original prefix, and 10.64898/2026.04.07.716910 under the one it moved to.
 * Matching the dated stem rather than a fixed prefix keeps both working, and
 * leaves versioned DOIs whose version is part of the identifier (ChemRxiv's
 * 10.26434/chemrxiv.15011459/v1) untouched.
 */
const DATED_PREPRINT_DOI = /^10\.\d{4,9}\/\d{4}\.\d{2}\.\d{2}\.\d+/;
const LANDING_PAGE_SUFFIX = /[./](full|full-text|abstract|pdf|epdf|html|supplementary)$/i;

/** DOI embedded in a landing URL; preprint version and format suffixes are stripped. */
export function extractDoi(url: string): string | undefined {
  let decoded = url;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    // Keep the raw URL.
  }
  const match = decoded.match(/10\.\d{4,9}\/[^\s?#"<>]+/);
  if (!match) return undefined;
  let doi = match[0].replace(/[.,;)]+$/, "");
  const dated = doi.match(DATED_PREPRINT_DOI);
  if (dated) {
    doi = dated[0];
  } else if (doi.startsWith("10.1101/")) {
    doi = doi.match(/^10\.1101\/\d+/)?.[0] ?? doi;
  } else {
    doi = doi.replace(LANDING_PAGE_SUFFIX, "");
  }
  return normaliseDoi(doi);
}

/** Search-engine titles carry site suffixes ("… - PMC", "… | Nature Communications"). */
export function cleanSearchTitle(title: string): string {
  return title
    .replace(/\s+[-|–]\s+(PMC|PubMed|bioRxiv|medRxiv|arXiv|ScienceDirect|ResearchGate)\b.*$/i, "")
    .replace(/\s+\|\s+[^|]+$/, "")
    .trim();
}

export function parseCrossrefWork(work: Record<string, unknown>): RegistryRecord | undefined {
  const doi = typeof work.DOI === "string" ? normaliseDoi(work.DOI) : "";
  if (!doi) return undefined;

  const titles = Array.isArray(work.title) ? work.title : [];
  const title = typeof titles[0] === "string" ? titles[0].replace(/\s+/g, " ").trim() : undefined;

  const authors = Array.isArray(work.author) ? (work.author as Array<Record<string, unknown>>) : [];
  const first = authors.find((author) => author?.sequence === "first") ?? authors[0];
  const family = typeof first?.family === "string" ? first.family.trim() : undefined;
  const firstAuthor = family || (typeof first?.name === "string" ? first.name.trim() : undefined);

  const year = (["published", "issued"] as const)
    .map((key) => {
      const parts = (work[key] as { "date-parts"?: unknown[][] } | undefined)?.["date-parts"];
      const value = Array.isArray(parts?.[0]) ? Number(parts[0][0]) : NaN;
      return Number.isInteger(value) && value > 1000 ? value : undefined;
    })
    .find((value) => value !== undefined);

  const relation = (work.relation ?? {}) as Record<string, unknown>;
  const relatedDois = ["has-preprint", "is-preprint-of"]
    .flatMap((key) => (Array.isArray(relation[key]) ? (relation[key] as Array<Record<string, unknown>>) : []))
    .filter((entry) => entry?.["id-type"] === "doi" && typeof entry.id === "string")
    .map((entry) => normaliseDoi(entry.id as string));

  return {
    doi,
    title,
    firstAuthor,
    year,
    isPreprint: work.type === "posted-content",
    relatedDois,
  };
}

export function titlesMatch(a: string, b: string): boolean {
  return jaccard(tokenize(a), tokenize(b)) >= TITLE_MATCH;
}

/**
 * Crossref serves /works/<doi> with the DOI's slash literal and 404s on a
 * percent-encoded one, so encode each segment and rejoin rather than encoding
 * the whole identifier.
 */
export function crossrefWorkUrl(doi: string): string {
  return `${CROSSREF}/${doi.split("/").map(encodeURIComponent).join("/")}`;
}

/**
 * Crossref throttles anonymous clients hard: in a five-row batch nearly every
 * first attempt came back 429, which left rows with no title, author or
 * preprint relation and so defeated deduplication. Identify the client, retry
 * the throttled statuses, and allow for the 4-7s a bibliographic query can
 * legitimately take, under a per-row budget so a slow registry cannot hold up
 * the request.
 */
const REQUEST_TIMEOUT_MS = 8000;
const ROW_BUDGET_MS = 12000;
const MAX_ATTEMPTS = 3;
const RETRY_STATUS = new Set([429, 502, 503, 504]);

export function shouldRetryStatus(status: number): boolean {
  return RETRY_STATUS.has(status);
}

/** Crossref's polite pool wants a contact; CROSSREF_MAILTO supplies one if set. */
export function crossrefUserAgent(mailto?: string): string {
  const contact = mailto?.trim();
  const suffix = contact ? `; mailto:${contact}` : "";
  return `novelty-quest/0.4 (+https://github.com/tammy357/novelty-quest${suffix})`;
}

export function retryDelayMs(retryAfterHeader: string | null, attempt: number): number {
  const seconds = Number(retryAfterHeader);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 2000);
  return Math.min(500 * (attempt + 1), 2000);
}

function configuredMailto(): string | undefined {
  return typeof process !== "undefined" ? process.env?.CROSSREF_MAILTO : undefined;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function crossrefJson(url: string): Promise<Record<string, unknown> | undefined> {
  const deadline = Date.now() + ROW_BUDGET_MS;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return undefined;
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": crossrefUserAgent(configuredMailto()) },
        signal: AbortSignal.timeout(Math.min(REQUEST_TIMEOUT_MS, remaining)),
      });
      if (shouldRetryStatus(response.status) && attempt < MAX_ATTEMPTS - 1) {
        await sleep(retryDelayMs(response.headers.get("retry-after"), attempt));
        continue;
      }
      if (!response.ok) return undefined;
      const data = (await response.json()) as { message?: Record<string, unknown> };
      return data.message;
    } catch {
      if (attempt === MAX_ATTEMPTS - 1) return undefined;
      await sleep(retryDelayMs(null, attempt));
    }
  }
  return undefined;
}

/** Resolve a search hit against Crossref by DOI, else by a strict title match. */
export async function lookupRegistryRecord(hit: { title: string; url: string }): Promise<RegistryRecord | undefined> {
  const doi = extractDoi(hit.url);
  if (doi) {
    const work = await crossrefJson(crossrefWorkUrl(doi));
    const record = work ? parseCrossrefWork(work) : undefined;
    if (record) return record;
  }

  const title = cleanSearchTitle(hit.title);
  if (!title) return undefined;
  const params = new URLSearchParams({ "query.bibliographic": title, rows: "5", select: CROSSREF_FIELDS });
  const list = await crossrefJson(`${CROSSREF}?${params}`);
  const items = Array.isArray(list?.items) ? (list.items as Array<Record<string, unknown>>) : [];
  for (const item of items) {
    if (item.type === "component") continue;
    const record = parseCrossrefWork(item);
    if (record?.title && titlesMatch(record.title, title)) return record;
  }
  return undefined;
}
