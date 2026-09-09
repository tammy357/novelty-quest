/** Convert a free-text duration into working hours. 1 day = 8 h, 1 week = 5 days. */
export function durationToHours(duration: string | undefined): number {
  const match = /(\d+(?:\.\d+)?)\s*(week|wk|day|hour|hr|h|month)/i.exec(duration ?? "");
  if (!match) return 0;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  if (unit.startsWith("month")) return value * 4 * 5 * 8;
  if (unit.startsWith("week") || unit === "wk") return value * 5 * 8;
  if (unit.startsWith("day")) return value * 8;
  return value;
}

export const WORKING_HOURS_PER_DAY = 8;
export const WORKING_DAYS_PER_WEEK = 5;
export const WORKING_HOURS_PER_WEEK = WORKING_HOURS_PER_DAY * WORKING_DAYS_PER_WEEK;

export function hoursToWorkingDays(hours: number): number {
  return hours / WORKING_HOURS_PER_DAY;
}

export function formatWorkingDuration(hours: number): string {
  if (hours <= 0) return "duration not estimated";
  if (hours < 16) return `${Math.round(hours)} h`;
  const days = hours / WORKING_HOURS_PER_DAY;
  if (days < 6) return `${Math.round(days)} days`;
  const weeks = days / WORKING_DAYS_PER_WEEK;
  return `${Math.round(weeks * 10) / 10} weeks`;
}
