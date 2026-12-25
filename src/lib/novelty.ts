import type { NoveltyLabel } from "@/types/research";

export type NoveltyStatus = "red" | "amber" | "green";

export interface NoveltyVerdict {
  status: NoveltyStatus;
  /** Identical to the NoveltyLabel; the badge never rewords the verdict. */
  label: NoveltyLabel;
  /** What the reader should do next given this verdict. */
  recommendation: string;
}

const PRESENTATION: Record<NoveltyLabel, Omit<NoveltyVerdict, "label">> = {
  "Prior art exists": {
    status: "red",
    recommendation:
      "Differentiate before committing resources: change the target variable, material system, or measurement regime so the study no longer shares all three dimensions with the closest source.",
  },
  "Close prior art exists": {
    status: "amber",
    recommendation:
      "Position the study against the closest sources below and sharpen the claim around the dimension they do not share.",
  },
  "Adjacent work exists": {
    status: "amber",
    recommendation:
      "Use the adjacent sources below for methods and controls, and run a targeted database search for closer prior art before starting work.",
  },
  "No overlapping work retrieved": {
    status: "green",
    recommendation:
      "Proceed. Pre-register the protocol, run a targeted database search for prior art, and secure reagent lead times early.",
  },
};

export function getNoveltyVerdict(label: NoveltyLabel): NoveltyVerdict {
  return { label, ...PRESENTATION[label] };
}
