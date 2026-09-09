export type ProvenanceKind = "sourced" | "estimated";

export interface Provenance {
  kind: ProvenanceKind;
  /** Set only when kind is sourced and the URL is one of the retrieved documents. */
  url?: string;
  /** Set when kind is estimated — one line the reader can act on. */
  assumption?: string;
}

export type StepConfidence = "high" | "medium" | "low";

export interface EvidencePaper {
  title: string;
  url: string;
  /** Search-engine relevance in [0, 1], when known. */
  score?: number;
}

export interface ProtocolQuantity {
  label: string;
  value: string;
  provenance: Provenance;
}

export interface ProtocolStep {
  title: string;
  detail: string;
  duration: string;
  durationProvenance: Provenance;
  technique: string;
  confidence: StepConfidence;
  confidenceReason: string;
  quantities: ProtocolQuantity[];
}

export interface BudgetItem {
  item: string;
  supplier: string;
  cat: string;
  cost: number;
  provenance: Provenance;
}

export interface TimelineTask {
  week: number;
  task: string;
}

export interface FailureMode {
  mode: string;
  /** Protocol step title this failure threatens. */
  step: string;
  /** Concrete mitigation, or the exact phrase "no mitigation identified". */
  mitigation: string;
}

export interface ResearchRequest {
  hypothesis: string;
}

export interface ResearchResponse {
  score: number;
  rationale?: string;
  scoreProvenance: Provenance;
  papers: EvidencePaper[];
  protocol: ProtocolStep[];
  failures: FailureMode[];
  budget: BudgetItem[];
  timeline: TimelineTask[];
}
