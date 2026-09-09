export type PromptPaper = {
  title: string;
  url: string;
  snippet: string;
  relevance?: number;
};

export function buildSynthesisPrompt(hypothesis: string, papers: PromptPaper[]): string {
  const literature = papers.slice(0, 5).map((paper, index) => ({
    n: index + 1,
    title: paper.title,
    url: paper.url,
    relevance: paper.relevance,
    snippet: paper.snippet.slice(0, 140),
  }));

  const allowed = literature.map((paper) => paper.url);

  return `Score this research claim and write an honest experimental campaign. Return ONLY JSON.

Hypothesis: ${JSON.stringify(hypothesis)}
Literature (the ONLY allowed sourced URLs): ${JSON.stringify(literature)}
Allowed sourced URLs: ${JSON.stringify(allowed)}

Honesty (non-negotiable):
- Never invent a supplier, catalogue number, price, citation, or concentration.
- Never emit placeholder vendor names (BioSup, ChemLab, Acme, GenericLab). If the vendor is not in the literature, supplier is exactly "supplier not resolved".
- Every fact has provenance: {kind:"sourced",url} using an allowed URL, or {kind:"estimated",assumption} with a one-line assumption.
- If a value is not in the literature above, it is estimated. Do not label estimates as sourced.
- Budget: do not name a vendor unless that vendor appears in the literature. Never emit SKUs. Costs are estimates unless a retrieved snippet states a price.
- Completeness: after listing reagents, add any items the protocol implies but the list omitted — reference assay kits, sample sourcing, instrument access, essential consumables. Mark those estimated.
- Protocol durations and reagent concentrations: sourced only if the cited paper states them; otherwise estimated with the assumption (e.g. "common starting concentration for this class of assay").
- Do not invent a multi-week project calendar. Durations belong on protocol steps only.

novelty.score scores THIS claim (intervention + system + endpoint). Reviews and encyclopedias are not direct prior art. directPriors = how many listed papers already tested this same claim.

protocol: 6 sequential lab steps with experiment-specific titles. Each step has confidence HIGH|MEDIUM|LOW and a short reason. HIGH only for routine published technique. LOW for the step the result actually hinges on (usually one step).
quantities: reagent concentrations used in that step (may be empty).

failures: 3 to 5 failure modes intrinsic to the hypothesis's hardest claim, not generic lab risks (not "contamination" or "pipette error"). Each: the failure, which protocol step it threatens (use that step's title), and the mitigation or exactly "no mitigation identified". Example flavour for a blood CRP electrode: fouling by whole blood; endogenous CRP above the spike range; antibody batch variability.

{
  "novelty": {"score": 72, "directPriors": 1, "rationale": "What exists vs what this claim still tests."},
  "protocol": [
    {"title": "specific prep step", "detail": "...", "duration": "3 days", "durationProvenance": {"kind": "estimated", "assumption": "typical prep"}, "technique": "...", "confidence": "high", "confidenceReason": "routine published technique", "quantities": []},
    {"title": "specific intervention step", "detail": "...", "duration": "1 week", "durationProvenance": {"kind": "estimated", "assumption": "typical treatment window"}, "technique": "...", "confidence": "medium", "confidenceReason": "adapted from related methods", "quantities": []},
    {"title": "specific control step", "detail": "...", "duration": "1 week", "durationProvenance": {"kind": "estimated", "assumption": "matched to intervention"}, "technique": "...", "confidence": "high", "confidenceReason": "standard control design", "quantities": []},
    {"title": "specific measurement step", "detail": "...", "duration": "4 days", "durationProvenance": {"kind": "estimated", "assumption": "instrument queue"}, "technique": "...", "confidence": "low", "confidenceReason": "the hypothesis is decided here", "quantities": []},
    {"title": "specific analysis step", "detail": "...", "duration": "3 days", "durationProvenance": {"kind": "estimated", "assumption": "analysis time"}, "technique": "...", "confidence": "medium", "confidenceReason": "standard stats", "quantities": []},
    {"title": "specific validation step", "detail": "...", "duration": "1 week", "durationProvenance": {"kind": "estimated", "assumption": "one replicate round"}, "technique": "...", "confidence": "medium", "confidenceReason": "independent repeat", "quantities": []}
  ],
  "failures": [
    {"mode": "...", "step": "specific measurement step", "mitigation": "..."}
  ],
  "budget": [
    {"item": "string", "supplier": "supplier not resolved", "cat": "string", "cost": 100, "provenance": {"kind": "estimated", "assumption": "lab-scale list-price order of magnitude, not a quote"}}
  ]
}`;
}
