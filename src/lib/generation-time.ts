import type { ProtocolStep } from "../types/research";
import { durationToHours, formatWorkingDuration, WORKING_HOURS_PER_WEEK } from "./duration";

export interface OrganismClock {
  name: string;
  generationWeeks: number;
}

const CLOCKS: Array<{ pattern: RegExp; clock: OrganismClock }> = [
  { pattern: /\b(oryza|rice)\b/i, clock: { name: "rice (Oryza sativa)", generationWeeks: 16 } },
  { pattern: /\barabidopsis\b/i, clock: { name: "Arabidopsis thaliana", generationWeeks: 8 } },
  { pattern: /\b(maize|zea mays|corn)\b/i, clock: { name: "maize", generationWeeks: 12 } },
  { pattern: /\b(wheat|triticum)\b/i, clock: { name: "wheat", generationWeeks: 16 } },
  { pattern: /\b(mouse|mice|murine)\b/i, clock: { name: "mouse", generationWeeks: 10 } },
  { pattern: /\b(rat|rats)\b/i, clock: { name: "rat", generationWeeks: 12 } },
];

const WHOLE_ORGANISM =
  /\b(transgenic|transform(?:ation|ed)|regenerat|T0\b|T1\b|T2\b|seed-to-seed|grain yield|whole[- ]plant|field trial|knockout|knock-in|overexpress)\b/i;

const PREFERRED_BOTTLENECK = /\b(yield|grain|T1\b|T0\b|regenerat|field)\b/i;
const BOTTLENECK =
  /\b(yield|grain|T1\b|T0\b|regenerat|transform|field|phenotype|drought|seed)\b/i;

export function detectOrganismClock(hypothesis: string, protocol: ProtocolStep[]): OrganismClock | null {
  const text = `${hypothesis} ${protocol.map((step) => `${step.title} ${step.detail}`).join(" ")}`;
  if (!WHOLE_ORGANISM.test(text)) return null;
  for (const entry of CLOCKS) {
    if (entry.pattern.test(text)) return entry.clock;
  }
  return null;
}

export function protocolWeeks(protocol: ProtocolStep[]): number {
  const hours = protocol.reduce((sum, step) => sum + durationToHours(step.duration), 0);
  return hours / WORKING_HOURS_PER_WEEK;
}

/**
 * If whole-organism work compresses the organism's generation time, lengthen the
 * bottleneck step (yield / T1 / regeneration) and mark it so confidence can go LOW.
 */
export function applyBiologicalTimescale(hypothesis: string, protocol: ProtocolStep[]): ProtocolStep[] {
  const clock = detectOrganismClock(hypothesis, protocol);
  if (!clock || protocol.length === 0) return protocol;

  const total = protocolWeeks(protocol);
  if (total + 0.05 >= clock.generationWeeks) return protocol;

  const shortfallWeeks = clock.generationWeeks - total;
  const index = bottleneckIndex(protocol);
  const currentHours = durationToHours(protocol[index].duration);
  const addedHours = shortfallWeeks * WORKING_HOURS_PER_WEEK;
  const revised = formatWorkingDuration(currentHours + addedHours);
  const assumption = `${clock.name} generation time is ~${clock.generationWeeks} weeks seed-to-seed; the draft compressed it into ${formatWorkingDuration(total * WORKING_HOURS_PER_WEEK)}.`;

  return protocol.map((step, i) => {
    if (i !== index) return step;
    return {
      ...step,
      duration: revised,
      durationProvenance: {
        kind: "estimated",
        assumption,
      },
      confidence: "low",
      confidenceReason: `Duration was revised to respect ${clock.name} generation time (~${clock.generationWeeks} weeks). The hypothesis hinges on this step remaining biologically feasible.`,
    };
  });
}

function bottleneckIndex(protocol: ProtocolStep[]): number {
  const preferred = protocol.findIndex((step) => PREFERRED_BOTTLENECK.test(step.title));
  if (preferred >= 0) return preferred;
  const named = protocol.findIndex((step) => BOTTLENECK.test(step.title));
  if (named >= 0) return named;
  const inDetail = protocol.findIndex((step) => BOTTLENECK.test(`${step.title} ${step.detail}`));
  if (inDetail >= 0) return inDetail;
  return protocol.reduce((best, step, i, all) => {
    return durationToHours(step.duration) > durationToHours(all[best].duration) ? i : best;
  }, 0);
}

export function hasLowConfidence(protocol: ProtocolStep[]): boolean {
  return protocol.some((step) => step.confidence === "low");
}

export function forceHingeLow(protocol: ProtocolStep[], hingeTitle?: string): ProtocolStep[] {
  if (protocol.length === 0) return protocol;
  const index = hingeTitle
    ? protocol.findIndex((step) => step.title.toLowerCase() === hingeTitle.toLowerCase())
    : bottleneckIndex(protocol);
  const target = index >= 0 ? index : bottleneckIndex(protocol);
  return protocol.map((step, i) =>
    i === target
      ? {
          ...step,
          confidence: "low",
          confidenceReason:
            step.confidence === "low" && step.confidenceReason
              ? step.confidenceReason
              : "The result hinges on this step; duration or feasibility is the least defensible claim in the protocol.",
        }
      : step,
  );
}
