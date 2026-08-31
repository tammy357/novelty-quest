export type NoveltyStatus = "red" | "amber" | "green";

export interface NoveltyVerdict {
  status: NoveltyStatus;
  label: string;
  description: string;
  /** What the reader should do next given this verdict. */
  recommendation: string;
}

const VERDICTS: Record<NoveltyStatus, Omit<NoveltyVerdict, "status">> = {
  red: {
    label: "Prior Art Found",
    description: "Strong overlap detected with existing work.",
    recommendation:
      "Differentiate before committing resources: change the target variable, material system, or measurement regime, and state explicitly what the closest prior work did not test.",
  },
  amber: {
    label: "Similar Work",
    description: "Related studies exist; novelty may require tighter differentiation.",
    recommendation:
      "Position the study against the two or three closest papers below and sharpen the novel claim into a single falsifiable statement before starting work.",
  },
  green: {
    label: "High Innovation Potential",
    description: "Low overlap detected across indexed literature.",
    recommendation:
      "Proceed. Pre-register the protocol, confirm the absence of prior art with a targeted database search, and secure reagent lead times early.",
  },
};

/** The score rises as fewer prior works are found, so a high score means novel. */
export function getNoveltyStatus(score: number): NoveltyStatus {
  if (score >= 70) return "green";
  if (score >= 40) return "amber";
  return "red";
}

export function getNoveltyVerdict(score: number): NoveltyVerdict {
  const status = getNoveltyStatus(score);
  return { status, ...VERDICTS[status] };
}
