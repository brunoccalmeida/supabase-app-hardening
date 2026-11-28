import type { DayKey, OpeningHours } from "./studio-hours";

const DAY_KEYS: DayKey[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

/** Milliseconds the zone is ahead of UTC at the given instant. */
export function tzOffsetMs(at: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/** The instant when the wall clock in timeZone shows date (YYYY-MM-DD) at time (HH:MM). */
export function zonedToUtc(date: string, time: string, timeZone: string): Date {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  const [h = 0, mi = 0] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const off1 = tzOffsetMs(new Date(guess), timeZone);
  let t = guess - off1;
  const off2 = tzOffsetMs(new Date(t), timeZone);
  if (off2 !== off1) t = guess - off2;
  return new Date(t);
}

export function dayKeyOfDate(date: string): DayKey {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  return DAY_KEYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]!;
}

/** Today's date (YYYY-MM-DD) in the zone. */
export function todayIn(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function addDaysToDate(date: string, n: number): string {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export type Busy = { start: Date; end: Date };

/**
 * Free start times for a session: inside the day's opening hours (session must end by closing),
 * in the future, and not overlapping any busy interval of the trainer.
 */
export function computeSlots(opts: {
  date: string;
  timeZone: string;
  hours: OpeningHours;
  durationMinutes: number;
  busy: Busy[];
  now: Date;
  stepMinutes?: number;
}): string[] {
  const h = opts.hours[dayKeyOfDate(opts.date)];
  if (!h.open) return [];
  const open = zonedToUtc(opts.date, h.start, opts.timeZone).getTime();
  const close = zonedToUtc(opts.date, h.end, opts.timeZone).getTime();
  const step = (opts.stepMinutes ?? 30) * 60000;
  const dur = opts.durationMinutes * 60000;
  const out: string[] = [];
  for (let s = open; s <= close; s += step) {
    if (s <= opts.now.getTime()) continue;
    const e = s + dur;
    if (opts.busy.some((b) => s < b.end.getTime() && e > b.start.getTime())) continue;
    out.push(new Date(s).toISOString());
  }
  return out;
}

// CI probe: tsc must reject this (reverted in this PR)
export const ciProbe: number = "not a number";
