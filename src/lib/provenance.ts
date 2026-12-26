import type {
  BudgetFieldProvenance,
  BudgetItem,
  FailureMode,
  ProtocolQuantity,
  Provenance,
  StepConfidence,
} from "../types/research";
import { isInternalCostCentre } from "./suppliers";

export const UNRESOLVED_SUPPLIER = "supplier not resolved";

export const DEFAULT_ESTIMATE_ASSUMPTION =
  "Model estimate; not taken from a retrieved document.";

export const SCORE_ASSUMPTION =
  "Overlap is 0.7× the strongest retrieved hit + 0.3× the mean of the top three (each hit 0.65× engine score + 0.35× token Jaccard), using peer-reviewed and preprint sources only, after preprint and journal versions of one work are collapsed. Unindexed web and repository uploads are excluded from the prior-art score and count. The verdict comes only from the per-row intervention, system and endpoint tags, never from overlap.";

export const PROVENANCE_KEY =
  "† sourced from retrieved literature · * estimate (assumption follows the value)";

export const PROTOCOL_DURATION_DEFAULT =
  "All durations in this section are model estimates unless marked.";

export const BUDGET_FIELD_DEFAULT =
  "Supplier, catalogue number, price, and lead time are estimates unless marked SOURCED.";

const CATALOGUE_NO = /\b(?:cat(?:alogue)?\.?\s*no\.?|sku|cas(?:\s*no\.?)?)\s*[:#]?\s*[A-Za-z0-9-]+/gi;

export function estimated(assumption?: string): Provenance {
  const line = assumption?.trim();
  return { kind: "estimated", assumption: line || DEFAULT_ESTIMATE_ASSUMPTION };
}

export function sourced(url: string): Provenance {
  return { kind: "sourced", url };
}

export function isAllowedSourceUrl(url: string | undefined, allowedUrls: Set<string>): boolean {
  if (!url) return false;
  return allowedUrls.has(url.trim());
}

/**
 * A fact is sourced only if it cites a URL we actually retrieved.
 * Anything else is an estimate, including a model that labelled itself sourced.
 */
export function coerceProvenance(raw: unknown, allowedUrls: Set<string>): Provenance {
  if (!raw || typeof raw !== "object") {
    return estimated();
  }
  const record = raw as Record<string, unknown>;
  const kind = String(record.kind ?? record.type ?? "").toLowerCase();
  const url = typeof record.url === "string" ? record.url.trim() : "";
  const assumption = typeof record.assumption === "string" ? record.assumption.trim() : "";

  if (kind === "sourced" && isAllowedSourceUrl(url, allowedUrls)) {
    return sourced(url);
  }

  return estimated(assumption);
}

export function stripCatalogueNumbers(value: string): string {
  return value.replace(CATALOGUE_NO, "").replace(/\s{2,}/g, " ").trim();
}

const PLACEHOLDER_SUPPLIER =
  /^(biosup|chemlab|chem lab|acme|generic(?:\s+lab)?|labco|reagents? r us)$/i;

export const PRICE_UNEXTRACTED =
  "Price was not extracted from a fetched product page.";
export const LEAD_UNEXTRACTED =
  "Lead time was not extracted from a fetched product page.";
export const CATALOGUE_UNEXTRACTED =
  "Catalogue number was not taken from a product page.";
export const SUPPLIER_UNRESOLVED =
  "Supplier was not resolved against a catalogue page.";

export function estimatedFields(overrides: Partial<BudgetFieldProvenance> = {}): BudgetFieldProvenance {
  return {
    supplier: estimated(SUPPLIER_UNRESOLVED),
    catalogueNumber: estimated(CATALOGUE_UNEXTRACTED),
    price: estimated(PRICE_UNEXTRACTED),
    leadTime: estimated(LEAD_UNEXTRACTED),
    ...overrides,
  };
}

export function budgetFields(item: BudgetItem): BudgetFieldProvenance {
  if (item.fields) return item.fields;
  return estimatedFields({
    supplier: item.provenance,
    catalogueNumber: item.catalogueNumber ? item.provenance : estimated(CATALOGUE_UNEXTRACTED),
    price: item.provenance,
  });
}

export function sanitizeBudgetItem(
  item: string,
  supplier: string,
  cat: string,
  cost: number,
  rawProvenance: unknown,
  allowedUrls: Set<string>,
): BudgetItem {
  const provenance = coerceProvenance(rawProvenance, allowedUrls);
  const cleanItem = stripCatalogueNumbers(item);
  const cleanCat = cat.trim() || "Uncategorised";
  const safeCost = Number.isFinite(cost) ? Math.round(cost) : 0;
  const named = supplier.trim();
  const placeholder = !named || PLACEHOLDER_SUPPLIER.test(named);

  if (provenance.kind === "sourced") {
    return {
      item: cleanItem,
      supplier: placeholder ? UNRESOLVED_SUPPLIER : named,
      cat: cleanCat,
      cost: safeCost,
      provenance,
      fields: estimatedFields({
        supplier: placeholder ? estimated(SUPPLIER_UNRESOLVED) : provenance,
        price: estimated(PRICE_UNEXTRACTED),
        leadTime: estimated(LEAD_UNEXTRACTED),
      }),
    };
  }

  const internal = isInternalCostCentre(supplier);
  const assumption =
    provenance.assumption && provenance.assumption !== DEFAULT_ESTIMATE_ASSUMPTION
      ? provenance.assumption
      : internal
        ? "Internal cost centre; figure is a model estimate, not a quote."
        : "Supplier and price unresolved; figure is a model estimate, not a catalogue quotation.";
  const row = { kind: "estimated" as const, assumption };
  return {
    item: cleanItem,
    supplier: internal && !placeholder ? named : UNRESOLVED_SUPPLIER,
    cat: cleanCat,
    cost: safeCost,
    provenance: row,
    fields: estimatedFields({
      supplier: internal && !placeholder ? estimated(assumption) : estimated(SUPPLIER_UNRESOLVED),
      price: estimated(assumption),
    }),
  };
}

export function normalizeConfidence(rawLevel: unknown, rawReason: unknown): {
  confidence: StepConfidence;
  confidenceReason: string;
} {
  const level = String(rawLevel ?? "").toLowerCase();
  const confidence: StepConfidence =
    level === "high" || level === "medium" || level === "low" ? level : "medium";
  const reason = String(rawReason ?? "").trim();
  return {
    confidence,
    confidenceReason:
      reason ||
      (confidence === "medium"
        ? "Confidence was not stated; treat the step as unverified."
        : `Model rated this ${confidence}.`),
  };
}

export function normalizeQuantity(raw: unknown, allowedUrls: Set<string>): ProtocolQuantity | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const label = String(record.label ?? record.name ?? record.reagent ?? "").trim();
  const value = String(record.value ?? record.amount ?? record.concentration ?? "").trim();
  if (!label || !value) return null;
  return {
    label,
    value: stripCatalogueNumbers(value),
    provenance: coerceProvenance(record.provenance, allowedUrls),
  };
}

export function normalizeFailure(raw: unknown, stepTitles: string[]): FailureMode | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const mode = String(record.mode ?? record.failure ?? record.risk ?? "").trim();
  if (!mode) return null;
  const requested = String(record.step ?? record.threatens ?? "").trim();
  const step =
    stepTitles.find((title) => title.toLowerCase() === requested.toLowerCase()) ||
    stepTitles.find((title) => requested && title.toLowerCase().includes(requested.toLowerCase())) ||
    requested ||
    "Unspecified step";
  const mitigation = String(record.mitigation ?? "").trim() || "no mitigation identified";
  return { mode, step, mitigation };
}

export function budgetItemHref(item: BudgetItem): string | null {
  const fields = budgetFields(item);
  if (fields.supplier.kind === "sourced" && fields.supplier.url) return fields.supplier.url;
  if (fields.catalogueNumber.kind === "sourced" && fields.catalogueNumber.url) {
    return fields.catalogueNumber.url;
  }
  if (item.provenance.kind === "sourced" && item.provenance.url) return item.provenance.url;
  return null;
}
