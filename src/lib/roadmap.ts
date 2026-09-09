import type { ProtocolStep, ResearchRoadmap, TimelineTask } from "@/types/research";
import {
  WORKING_HOURS_PER_DAY,
  WORKING_HOURS_PER_WEEK,
  durationToHours,
  formatWorkingDuration,
} from "@/lib/duration";

/** One week of reagent orders / instrument booking before hands-on work starts. */
export const ROADMAP_LEAD_DAYS = 5;

/** Working days left idle between sequential steps (queues, incubations, analysis wait). */
export const ROADMAP_GAP_DAYS = 2;

export const ROADMAP_SLACK_ASSUMPTION =
  "Calendar time = 1 week reagent/instrument lead + sequential step durations + 2 working days of dependency slack between each pair of steps. Hands-on time is the unscaled sum of protocol step durations.";

export function deriveRoadmap(steps: ProtocolStep[]): ResearchRoadmap {
  const handsOnHours = steps.reduce((sum, step) => sum + durationToHours(step.duration), 0);
  const gapHours = Math.max(0, steps.length - 1) * ROADMAP_GAP_DAYS * WORKING_HOURS_PER_DAY;
  const leadHours = ROADMAP_LEAD_DAYS * WORKING_HOURS_PER_DAY;
  const calendarHours = leadHours + handsOnHours + gapHours;

  const tasks: TimelineTask[] = [
    { week: 1, task: "Order reagents and confirm instrument access (lead time)" },
  ];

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
    slackAssumption: ROADMAP_SLACK_ASSUMPTION,
    handsOn: formatWorkingDuration(handsOnHours),
    calendar: formatWorkingDuration(calendarHours),
    tasks,
  };
}
