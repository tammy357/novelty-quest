import type { BudgetItem } from "../types/research";
import { budgetFields } from "./provenance";

/** Estimated lines are a point guess; the displayed range uses these factors. */
export const ESTIMATE_LOW_FACTOR = 0.7;
export const ESTIMATE_HIGH_FACTOR = 1.45;

export interface BudgetRange {
  low: number;
  high: number;
  point: number;
  hasEstimates: boolean;
}

export function isPriceEstimated(item: BudgetItem): boolean {
  return budgetFields(item).price.kind !== "sourced";
}

export function budgetTotal(items: BudgetItem[]): number {
  return items.reduce((sum, item) => sum + (Number.isFinite(item.cost) ? item.cost : 0), 0);
}

export function budgetRange(items: BudgetItem[]): BudgetRange {
  let low = 0;
  let high = 0;
  let point = 0;
  let hasEstimates = false;

  for (const item of items) {
    const cost = Number.isFinite(item.cost) ? item.cost : 0;
    point += cost;
    if (isPriceEstimated(item)) {
      hasEstimates = true;
      low += cost * ESTIMATE_LOW_FACTOR;
      high += cost * ESTIMATE_HIGH_FACTOR;
    } else {
      low += cost;
      high += cost;
    }
  }

  return {
    low: Math.round(low),
    high: Math.round(high),
    point: Math.round(point),
    hasEstimates,
  };
}
