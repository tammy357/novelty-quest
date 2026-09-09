import type { BudgetItem, ProtocolStep, Provenance, ResearchRoadmap, TimelineTask } from "../types/research";
import {
  WORKING_HOURS_PER_DAY,
  WORKING_HOURS_PER_WEEK,
  durationToHours,
  formatWorkingDuration,
} from "./duration";
import { budgetFields, estimated, sourced } from "./provenance";

/** One week of reagent orders / instrument booking before hands-on work starts. */
export const ROADMAP_LEAD_DAYS = 5;

/** Working days left idle between sequential steps (queues, incubations, analysis wait). */
export const ROADMAP_GAP_DAYS = 2;

export const ROADMAP_SLACK_ASSUMPTION =
  "Calendar time = 1 week reagent/instrument lead + sequential step durations + 2 working days of dependency slack between each pair of steps. Hands-on time is the unscaled sum of protocol step durations.";

export interface SourcedLead {
  item: string;
  weeks: number;
  days: number;
  sourcedDate?: string;
  url?: string;
}

export interface RoadmapLead {
  days: number;
  weeks: number;
  estimated: boolean;
  driver?: SourcedLead;
  assumption: string;
  provenance: Provenance;
}

export function longestSourcedLead(budget: BudgetItem[]): SourcedLead | null {
  let best: SourcedLead | null = null;
  for (const item of budget) {
    const fields = budgetFields(item);
    if (fields.leadTime.kind !== "sourced") continue;
    if (typeof item.leadWeeks !== "number" || !Number.isFinite(item.leadWeeks)) continue;
    const weeks = Math.max(1, Math.round(item.leadWeeks));
    if (!best || weeks > best.weeks) {
      best = {
        item: item.item,
        weeks,
        days: weeks * 5,
        sourcedDate: item.leadSourcedDate,
        url: fields.leadTime.url,
      };
    }
  }
  return best;
}

export function markCriticalPath(budget: BudgetItem[]): BudgetItem[] {
  const driver = longestSourcedLead(budget);
  if (!driver) {
    return budget.map((item) => ({ ...item, criticalPath: false }));
  }
  return budget.map((item) => {
    const fields = budgetFields(item);
    const onPath =
      fields.leadTime.kind === "sourced" &&
      typeof item.leadWeeks === "number" &&
      Math.max(1, Math.round(item.leadWeeks)) === driver.weeks;
    return { ...item, criticalPath: onPath };
  });
}

export function roadmapLeadFromBudget(budget: BudgetItem[]): RoadmapLead {
  const driver = longestSourcedLead(budget);
  if (!driver) {
    return {
      days: ROADMAP_LEAD_DAYS,
      weeks: 1,
      estimated: true,
      assumption: ROADMAP_SLACK_ASSUMPTION,
      provenance: estimated("No catalogue availability was extracted; 1 week reagent lead is assumed."),
    };
  }

  const dated = driver.sourcedDate ? `, sourced ${driver.sourcedDate}` : "";
  const assumption = `Lead time driven by ${driver.item}, ${driver.weeks} week${
    driver.weeks === 1 ? "" : "s"
  }${dated}. Calendar time = that lead + sequential step durations + 2 working days of dependency slack between each pair of steps. Hands-on time is the unscaled sum of protocol step durations.`;

  return {
    days: driver.days,
    weeks: driver.weeks,
    estimated: false,
    driver,
    assumption,
    provenance: driver.url ? sourced(driver.url) : { kind: "sourced" },
  };
}

export function deriveRoadmap(steps: ProtocolStep[], lead: RoadmapLead = {
  days: ROADMAP_LEAD_DAYS,
  weeks: 1,
  estimated: true,
  assumption: ROADMAP_SLACK_ASSUMPTION,
  provenance: estimated(),
}): ResearchRoadmap {
  const handsOnHours = steps.reduce((sum, step) => sum + durationToHours(step.duration), 0);
  const gapHours = Math.max(0, steps.length - 1) * ROADMAP_GAP_DAYS * WORKING_HOURS_PER_DAY;
  const leadHours = lead.days * WORKING_HOURS_PER_DAY;
  const calendarHours = leadHours + handsOnHours + gapHours;

  const leadTask = lead.driver
    ? `Order reagents — lead driven by ${lead.driver.item}, ${lead.driver.weeks} week${
        lead.driver.weeks === 1 ? "" : "s"
      }${lead.driver.sourcedDate ? `, sourced ${lead.driver.sourcedDate}` : ""}`
    : "Order reagents and confirm instrument access (lead time, ESTIMATED 1 week)";

  const tasks: TimelineTask[] = [{ week: 1, task: leadTask }];

  let cursorHours = leadHours;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const week = Math.max(1, Math.floor(cursorHours / WORKING_HOURS_PER_WEEK) + 1);
    tasks.push({ week, task: step.title });
    cursorHours += durationToHours(step.duration);
    if (i < steps.length - 1) {
      cursorHours += ROADMAP_GAP_DAYS * WORKING_HOURS_PER_DAY;
    }
  }

  return {
    slackAssumption: lead.assumption,
    handsOn: formatWorkingDuration(handsOnHours),
    calendar: formatWorkingDuration(calendarHours),
    tasks,
  };
}
