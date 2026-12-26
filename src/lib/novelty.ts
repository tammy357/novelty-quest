import type { NoveltyLabel } from "@/types/research";

/**
 * Tone signals confidence in the search, not desirability of the answer:
 * every verdict backed by retrieved tags is neutral, and an empty result —
 * the outcome to trust least — is flagged.
 */
export type NoveltyStatus = "neutral" | "low-confidence";

export interface NoveltyVerdict {
  status: NoveltyStatus;
  /** Identical to the NoveltyLabel; the badge never rewords the verdict. */
  label: NoveltyLabel;
  /** What the reader should do next given this verdict. */
  recommendation: string;
  /** Shown under the badge when the search itself is the weak link. */
  searchNote?: string;
}

const PRESENTATION: Record<NoveltyLabel, Omit<NoveltyVerdict, "label">> = {
  "Prior art exists": {
    status: "neutral",
    recommendation:
      "Differentiate before committing resources: change the target variable, material system, or measurement regime so the study no longer shares all three dimensions with the closest source.",
  },
  "Close prior art exists": {
    status: "neutral",
    recommendation:
      "Position the study against the closest sources below and sharpen the claim around the dimension they do not share.",
  },
  "Adjacent work exists": {
    status: "neutral",
    recommendation:
      "Use the adjacent sources below for methods and controls, and run a targeted database search for closer prior art before starting work.",
  },
  "No overlapping work retrieved": {
    status: "low-confidence",
    recommendation:
      "Treat this as a gap in the search, not as evidence of novelty, until a wider search agrees.",
    searchNote:
      "Widen the query: search the intervention, system and endpoint separately and with synonyms before relying on this result.",
  },
};

export function getNoveltyVerdict(label: NoveltyLabel): NoveltyVerdict {
  return { label, ...PRESENTATION[label] };
}
