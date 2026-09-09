import { estimated, estimatedFields, sourced } from "./provenance";
import { listedPriceIsSourced, listedPriceToGbp, type ProductExtract } from "./product-extract";
import { isInternalCostCentre } from "./suppliers";
import type { BudgetItem } from "../types/research";

export interface CatalogueHit {
  title: string;
  url: string;
  content: string;
}

export interface CatalogueMatch {
  supplier: string;
  catalogueNumber?: string;
  url: string;
  priceGbp?: number;
  snippet?: string;
}

const HOST_SUPPLIER: Array<{ host: string; supplier: string }> = [
  { host: "sigmaaldrich.com", supplier: "Sigma-Aldrich" },
  { host: "milliporesigma.com", supplier: "Sigma-Aldrich" },
  { host: "merckmillipore.com", supplier: "Millipore" },
  { host: "thermofisher.com", supplier: "Thermo Fisher Scientific" },
  { host: "fishersci.co.uk", supplier: "Fisher Scientific" },
  { host: "fishersci.com", supplier: "Fisher Scientific" },
  { host: "uk.vwr.com", supplier: "VWR" },
  { host: "vwr.com", supplier: "VWR" },
  { host: "neb.com", supplier: "New England Biolabs" },
  { host: "qiagen.com", supplier: "Qiagen" },
  { host: "promega.com", supplier: "Promega" },
  { host: "bio-rad.com", supplier: "Bio-Rad" },
  { host: "abcam.com", supplier: "Abcam" },
  { host: "tcichemicals.com", supplier: "TCI Chemicals" },
  { host: "fluorochem.co.uk", supplier: "Fluorochem" },
  { host: "strem.com", supplier: "Strem" },
  { host: "agilent.com", supplier: "Agilent" },
  { host: "corning.com", supplier: "Corning" },
  { host: "eppendorf.com", supplier: "Eppendorf" },
];

const CATALOGUE_NUMBER =
  /(?:cat(?:alogue|alog)?(?:ue)?(?:\s*(?:no\.?|number|#))?|sku|product\s*(?:no\.?|number|#)|item\s*(?:no\.?|#))\s*[:.#]?\s*([A-Z0-9][A-Z0-9./-]{2,})/i;

const SKIP_TARGET =
  /labor|technician|salary|overhead|access fee|core facility|instrument time|greenhouse|growth chamber|field plot|irrigation|infrastructure|facility|space\b|tools|equipment|chamber|plot setup|miscellaneous|pipette|software|license|tips\b|tubes\b|plates\b/i;

const REAGENTISH =
  /reagent|chemical|kit|plasmid|vector|molecular|antibiotic|oligo|primer|enzyme|media|medium|nuclease|cas9|dcas9|hygromycin|sgRNA|crispr/i;

function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

export function supplierFromCatalogueUrl(url: string): string | null {
  const host = hostname(url);
  const match = HOST_SUPPLIER.find((entry) => host === entry.host || host.endsWith(`.${entry.host}`));
  return match?.supplier ?? null;
}

export function extractCatalogueNumber(text: string): string | undefined {
  const match = CATALOGUE_NUMBER.exec(text);
  if (match) {
    const value = match[1].replace(/[.,;]+$/, "");
    if (isPlausibleCatalogueNumber(value)) return value;
  }
  const fromUrl =
    text.match(/\/product\/(?:sigma|mm|roche)\/([a-z0-9-]+)/i) ||
    text.match(/\/catalog\/product\/([a-z0-9-]+)/i) ||
    text.match(/\/en-gb\/products\/([a-z0-9-]+)/i) ||
    text.match(/\/products\/([a-z]{1,6}\d[a-z0-9-]*)/i);
  if (!fromUrl) return undefined;
  const value = fromUrl[1].toUpperCase();
  return isPlausibleCatalogueNumber(value) ? value : undefined;
}

function isPlausibleCatalogueNumber(value: string): boolean {
  return value.length >= 3 && value.length <= 24 && /[0-9]/.test(value);
}

/** Product SKU pages only — not PDFs, search indexes, or handbooks. */
export function isCatalogueProductUrl(url: string): boolean {
  try {
    const path = new URL(url).pathname.toLowerCase();
    if (/\.pdf$/.test(path)) return false;
    if (/\/(document|documents|technical-documents|technical-article|search|handbook|tfs-assets|libraryfiles)\b/.test(path)) {
      return false;
    }
    if (/\/product\/(sigma|mm|roche)\//.test(path)) return true;
    if (/\/products\/[a-z]{1,6}\d[a-z0-9-]*/.test(path)) return true;
    if (/\/catalog\/product\//.test(path)) return true;
    return /\/product\//.test(path);
  } catch {
    return false;
  }
}

export function pickCatalogueTarget(budget: BudgetItem[]): BudgetItem | null {
  return pickCatalogueTargets(budget)[0] ?? null;
}

/** Highest-cost buyable reagents first; skip labour, rooms, and field/greenhouse access. */
export function pickCatalogueTargets(budget: BudgetItem[], limit = 3): BudgetItem[] {
  const candidates = budget.filter(
    (item) =>
      !isInternalCostCentre(item.supplier) &&
      !SKIP_TARGET.test(item.item) &&
      !SKIP_TARGET.test(item.cat) &&
      item.cost > 0,
  );
  const reagents = candidates.filter((item) => REAGENTISH.test(item.item) || REAGENTISH.test(item.cat));
  const pool = reagents.length > 0 ? reagents : candidates;
  return [...pool].sort((a, b) => b.cost - a.cost).slice(0, limit);
}

export function catalogueSearchQuery(itemName: string): string {
  const cleaned = itemName
    .replace(/\b(binary vector construction|vector construction|construction|generation|synthesis|service)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim() || itemName;
  return `${cleaned} site:sigmaaldrich.com OR site:thermofisher.com OR site:neb.com`;
}

/**
 * Accept a catalogue identity only from a known supplier host.
 * Catalogue number is optional: supplier + product URL is enough to mark sourced.
 */
export function matchCatalogueHit(hits: CatalogueHit[], itemName: string): CatalogueMatch | null {
  const needle = itemName
    .toLowerCase()
    .split(/[\s/_-]+/)
    .filter((token) => token.length > 3);
  const matches: CatalogueMatch[] = [];
  for (const hit of hits) {
    const supplier = supplierFromCatalogueUrl(hit.url);
    if (!supplier) continue;
    if (!isCatalogueProductUrl(hit.url)) continue;
    const blob = `${hit.title} ${hit.content}`.toLowerCase();
    const mentionsItem = needle.length === 0 || needle.some((token) => blob.includes(token));
    if (!mentionsItem) continue;
    const catalogueNumber = extractCatalogueNumber(`${hit.url} ${hit.title} ${hit.content}`);
    if (!skuCompatible(itemName, hit.url, catalogueNumber)) continue;
    matches.push({
      supplier,
      catalogueNumber,
      url: hit.url,
      snippet: `${hit.title}\n${hit.content}`,
    });
  }
  matches.sort((a, b) => catalogueHitScore(b) - catalogueHitScore(a));
  return matches[0] ?? null;
}

function skuCompatible(itemName: string, url: string, catalogue?: string): boolean {
  const item = itemName.toLowerCase();
  const sku = `${url} ${catalogue ?? ""}`.toLowerCase();
  for (const tag of ["rfp", "gfp", "lenti", "vp64"]) {
    if (!item.includes(tag) && sku.includes(tag)) return false;
  }
  const slug = (() => {
    try {
      return new URL(url).pathname.split("/").filter(Boolean).pop() ?? "";
    } catch {
      return "";
    }
  })().toLowerCase();
  const tagged = slug.match(/^(dcas9p300)([a-z0-9]+)$/);
  if (tagged && tagged[2] && !item.includes(tagged[2])) return false;
  return true;
}

function catalogueHitScore(match: CatalogueMatch): number {
  const url = match.url;
  let score = 0;
  if (/\/(gb|uk)\/en\//i.test(url)) score += 3;
  else if (/\/us\/en\//i.test(url)) score += 2;
  else if (/\/en\//i.test(url)) score += 1;
  if (match.catalogueNumber) score += 2;
  return score;
}

export function applyCatalogueMatch(
  item: BudgetItem,
  match: CatalogueMatch,
  extract?: ProductExtract,
): BudgetItem {
  const priceSourced = listedPriceIsSourced(extract);
  const leadSourced = typeof extract?.leadWeeks === "number" && Number.isFinite(extract.leadWeeks);
  const cost = priceSourced
    ? listedPriceToGbp(extract!.listedPrice!, extract!.listedCurrency!)
    : item.cost;

  return {
    ...item,
    supplier: match.supplier,
    catalogueNumber: match.catalogueNumber,
    cost,
    provenance: sourced(match.url),
    packSize: extract?.packSize,
    listedCurrency: extract?.listedCurrency,
    listedPrice: extract?.listedPrice,
    leadWeeks: extract?.leadWeeks,
    leadLabel: extract?.leadLabel,
    leadSourcedDate: extract?.shipDate,
    fields: {
      supplier: sourced(match.url),
      catalogueNumber: match.catalogueNumber
        ? sourced(match.url)
        : estimated("Catalogue number was not found on the product page."),
      price: priceSourced
        ? sourced(match.url)
        : estimated("Price was not extracted from the fetched product page."),
      leadTime: leadSourced
        ? sourced(match.url)
        : estimated("Availability was not extracted from the fetched product page."),
    },
  };
}

export function fillImpliedBudgetItems(protocolQuantities: string[], budget: BudgetItem[]): BudgetItem[] {
  const existing = budget.map((item) => item.item.toLowerCase());
  const extras: BudgetItem[] = [];

  for (const label of protocolQuantities) {
    const key = label.trim();
    if (key.length < 3) continue;
    const already = existing.some(
      (item) => item.includes(key.toLowerCase()) || key.toLowerCase().includes(item),
    );
    if (already) continue;
    const assumption = "Implied by a protocol quantity; not listed in the draft budget.";
    extras.push({
      item: key,
      supplier: "supplier not resolved",
      cat: "Reagents",
      cost: 150,
      provenance: estimated(assumption),
      fields: estimatedFields({
        price: estimated(assumption),
      }),
    });
    existing.push(key.toLowerCase());
  }

  return extras.length ? [...budget, ...extras] : budget;
}
