export type ProvenanceKind = "sourced" | "estimated";

export interface Provenance {
  kind: ProvenanceKind;
  /** Set only when kind is sourced and the URL is one of the retrieved documents. */
  url?: string;
  /** Set when kind is estimated — one line the reader can act on. */
  assumption?: string;
}

export type StepConfidence = "high" | "medium" | "low";

export type SourceTier = "peer-reviewed" | "preprint" | "repository" | "unindexed";

/** Derived only from the per-row intervention / system / endpoint tags. */
export type NoveltyLabel =
  | "Prior art exists"
  | "Close prior art exists"
  | "Adjacent work exists"
  | "No overlapping work retrieved";

export interface EvidencePaper {
  /** Registry title when the registry resolved the row, otherwise the search-engine title. */
  title: string;
  url: string;
  /** Search-engine relevance in [0, 1], when known. */
  score?: number;
  tier: SourceTier;
  doi?: string;
  /** Surname of the first author, as returned by the registry. */
  firstAuthor?: string;
  /** Publication year, as returned by the registry. */
  year?: number;
  /** Preprint server that also hosts this work, e.g. "bioRxiv", after deduplication. */
  alsoOn?: string;
  sameIntervention?: boolean;
  sameSystem?: boolean;
  sameEndpoint?: boolean;
  priorVerdict?: "exact" | "partial" | "no";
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

export interface BudgetFieldProvenance {
  supplier: Provenance;
  catalogueNumber: Provenance;
  price: Provenance;
  leadTime: Provenance;
}

export interface BudgetItem {
  item: string;
  supplier: string;
  cat: string;
  /** GBP point figure used for totals. Sourced only when fields.price is sourced. */
  cost: number;
  /** Identity of the line (supplier/catalogue URL). Not a claim that price was verified. */
  provenance: Provenance;
  catalogueNumber?: string;
  fields: BudgetFieldProvenance;
  packSize?: string;
  listedCurrency?: string;
  listedPrice?: number;
  leadWeeks?: number;
  leadLabel?: string;
  leadSourcedDate?: string;
  /** True when this item's sourced lead is the longest in the campaign. */
  criticalPath?: boolean;
}

export interface TimelineTask {
  week: number;
  task: string;
}

export interface ResearchRoadmap {
  slackAssumption: string;
  handsOn: string;
  calendar: string;
  tasks: TimelineTask[];
}

export interface FailureMode {
  mode: string;
  /** Protocol step title this failure threatens. */
  step: string;
  /** Concrete mitigation, or the exact phrase "no mitigation identified". */
  mitigation: string;
}

export interface GovernanceNotice {
  title: string;
  detail: string;
  approvals: string[];
  triggers: string[];
}

export interface ResearchRequest {
  hypothesis: string;
}

export interface ResearchResponse {
  /** Internal blend used in tests; the brief shows noveltyLabel + overlap instead. */
  score: number;
  noveltyLabel: NoveltyLabel;
  /** Which branch of the novelty rule produced the label. */
  noveltyRule: string;
  /** Claim-to-literature closeness in [0, 1]. This is the only novelty number shown. */
  overlap: number;
  /** Filled from a fixed template over the evidence tags; never model-written. */
  rationale: string;
  scoreProvenance: Provenance;
  /** Peer-reviewed and preprint rows only, deduplicated. These are the "prior works indexed". */
  papers: EvidencePaper[];
  /** Unindexed web and repository rows: shown for methods, excluded from the count and the score. */
  methodBackground: EvidencePaper[];
  protocol: ProtocolStep[];
  governance: GovernanceNotice | null;
  failures: FailureMode[];
  budget: BudgetItem[];
  timeline: TimelineTask[];
  roadmapSlack: string;
  roadmapHandsOn: string;
  roadmapCalendar: string;
}
