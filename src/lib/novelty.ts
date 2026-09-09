import type { NoveltyLabel } from "@/types/research";

export type NoveltyStatus = "red" | "amber" | "green";

export interface NoveltyVerdict {
  status: NoveltyStatus;
  label: string;
  description: string;
  /** What the reader should do next given this verdict. */
  recommendation: string;
}

const VERDICTS: Record<NoveltyLabel, Omit<NoveltyVerdict, "status"> & { status: NoveltyStatus }> = {
  "exact match": {
    status: "red",
    label: "Exact match",
    description: "Retrieved literature already tests this intervention, system, and endpoint.",
    recommendation:
      "Differentiate before committing resources: change the target variable, material system, or measurement regime, and state explicitly what the closest prior work did not test.",
  },
  "similar work exists": {
    status: "amber",
    label: "Similar work exists",
    description: "Related studies exist; novelty may require tighter differentiation.",
    recommendation:
      "Position the study against the two or three closest papers below and sharpen the novel claim into a single falsifiable statement before starting work.",
  },
  "not found": {
    status: "green",
    label: "Not found",
    description: "No close prior test of this claim in the retrieved set.",
    recommendation:
      "Proceed. Pre-register the protocol, confirm the absence of prior art with a targeted database search, and secure reagent lead times early.",
  },
};

export function getNoveltyVerdict(label: NoveltyLabel): NoveltyVerdict {
  return VERDICTS[label];
}

/** @deprecated Prefer getNoveltyVerdict with a three-state label. */
export function getNoveltyStatusFromScore(score: number): NoveltyStatus {
  if (score >= 70) return "green";
  if (score >= 40) return "amber";
  return "red";
}
