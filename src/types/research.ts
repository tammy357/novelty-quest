export interface EvidencePaper {
  title: string;
  url: string;
  /** Search-engine relevance in [0, 1], when known. */
  score?: number;
}

export interface ProtocolStep {
  title: string;
  detail: string;
  duration: string;
  technique: string;
}

export interface BudgetItem {
  item: string;
  supplier: string;
  cat: string;
  cost: number;
}

export interface TimelineTask {
  week: number;
  task: string;
}

export interface ResearchRequest {
  hypothesis: string;
}

export interface ResearchResponse {
  score: number;
  rationale?: string;
  papers: EvidencePaper[];
  protocol: ProtocolStep[];
  budget: BudgetItem[];
  timeline: TimelineTask[];
}
