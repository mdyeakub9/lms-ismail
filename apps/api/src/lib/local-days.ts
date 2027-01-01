// Calendar days in the site's time zone (REQ-API-028, 045).

const DAY = 24 * 60 * 60 * 1000;

/** Turns a moment into its calendar day there, as "2026-12-25". */
export function dayFormatter(timeZone: string): (at: Date) => string {
  const format = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  return (at) => format.format(at);
}

/** The last `count` calendar days there, oldest first, ending today. */
export function lastDays(now: Date, timeZone: string, count: number): string[] {
  const today = Date.parse(`${dayFormatter(timeZone)(now)}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) => new Date(today - (count - 1 - i) * DAY).toISOString().slice(0, 10));
}

/** A moment safely before the first of those days; rows of an earlier day are left out when they are grouped. */
export function beforeLastDays(now: Date, count: number): Date {
  return new Date(now.getTime() - (count + 1) * DAY);
}
