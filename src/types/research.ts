export interface EvidencePaper {
  title: string;
  url: string;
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
  papers: EvidencePaper[];
  protocol: ProtocolStep[];
  budget: BudgetItem[];
  timeline: TimelineTask[];
}
