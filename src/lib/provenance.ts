import type { BudgetItem, FailureMode, ProtocolQuantity, Provenance, StepConfidence } from "@/types/research";
import { isInternalCostCentre } from "@/lib/suppliers";

export const UNRESOLVED_SUPPLIER = "Unresolved";

export const DEFAULT_ESTIMATE_ASSUMPTION =
  "Model estimate; not taken from a retrieved document.";

export const SCORE_ASSUMPTION =
  "Blend of retrieval overlap and a model judgment of whether those papers test this claim; not a systematic review.";

export const PROVENANCE_KEY =
  "† sourced from retrieved literature · * estimate (assumption follows the value)";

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

  if (provenance.kind === "sourced") {
    return {
      item: cleanItem,
      supplier: supplier.trim() || UNRESOLVED_SUPPLIER,
      cat: cleanCat,
      cost: safeCost,
      provenance,
    };
  }

  const internal = isInternalCostCentre(supplier);
  return {
    item: cleanItem,
    supplier: internal ? supplier.trim() : UNRESOLVED_SUPPLIER,
    cat: cleanCat,
    cost: safeCost,
    provenance: {
      kind: "estimated",
      assumption:
        provenance.assumption && provenance.assumption !== DEFAULT_ESTIMATE_ASSUMPTION
          ? provenance.assumption
          : internal
            ? "Internal cost centre; figure is a model estimate, not a quote."
            : "Supplier and price unresolved; figure is a model estimate, not a catalogue quotation.",
    },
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
  if (item.provenance.kind !== "sourced" || !item.provenance.url) return null;
  return item.provenance.url;
}
