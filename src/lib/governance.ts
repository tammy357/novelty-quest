import type { GovernanceNotice, ProtocolStep } from "../types/research";

interface Cue {
  pattern: RegExp;
  approval: string;
}

const CUES: Cue[] = [
  {
    pattern:
      /\b(human volunteers?|human participants?|human subjects?|healthy volunteers?|patients?|clinical trial|irb|institutional review board|informed consent|human blood|human serum|human plasma|human biopsy|human tissue|human sweat|pbmc|peripheral blood|human saliva|human urine|human donors?)\b/i,
    approval: "institutional review board (IRB) / human-research ethics approval",
  },
  {
    pattern:
      /\b(mouse|mice|murine|rat|rats|rabbit|rabbits|guinea pig|zebrafish|drosophila|animal model|animal work|in vivo|iacuc|home office licence|home office license|veterinary)\b/i,
    approval: "animal-use approval (IACUC or Home Office licence)",
  },
  {
    pattern:
      /\b(controlled substance|schedule [ivx1-5]+|select agent|dual-use|opioid|fentanyl|cocaine|thc\b|cannabis|ricin|toxin listed)\b/i,
    approval: "controlled-substance or select-agent licence",
  },
  {
    pattern:
      /\b(transgenic|agrobacterium-mediated|stable (?:transgenic )?lines?|T0\b|T1\b|T2\b|genetically modified|GMO\b|plant transformation|callus regeneration)\b/i,
    approval: "contained-use / GMO notification for transgenic organism generation",
  },
  {
    pattern:
      /\b(field (?:trial|release|plot)|environmental release|deliberate release|outdoor (?:trial|plot)|uncontained release)\b/i,
    approval: "field-release / deliberate-release consent",
  },
];

function haystack(hypothesis: string, protocol: ProtocolStep[]): string {
  const steps = protocol
    .map((step) => `${step.title} ${step.detail} ${step.technique} ${step.quantities.map((q) => q.label).join(" ")}`)
    .join(" ");
  return `${hypothesis} ${steps}`;
}

/**
 * Detect required approvals from the hypothesis and protocol text.
 * Returns null when nothing in the campaign implicates humans, animals,
 * controlled reagents, transgenic organisms, or field release.
 */
export function detectGovernance(hypothesis: string, protocol: ProtocolStep[]): GovernanceNotice | null {
  const text = haystack(hypothesis, protocol);
  const approvals: string[] = [];
  const triggers: string[] = [];

  for (const cue of CUES) {
    const match = text.match(cue.pattern);
    if (match && !approvals.includes(cue.approval)) {
      approvals.push(cue.approval);
      triggers.push(match[0]);
    }
  }

  if (approvals.length === 0) return null;

  return {
    title: "Required approval before laboratory work",
    detail: `This protocol uses language that implies ${approvals.join("; ")}. Do not start the numbered steps until the local approval is in hand.`,
    approvals,
    triggers,
  };
}
