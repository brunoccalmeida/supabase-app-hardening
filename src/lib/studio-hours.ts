export const DAYS = [
  { key: "mon", label: "Monday" },
  { key: "tue", label: "Tuesday" },
  { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" },
  { key: "fri", label: "Friday" },
  { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
] as const;
export type DayKey = (typeof DAYS)[number]["key"];
export type DayHours = { open: boolean; start: string; end: string };
export type OpeningHours = Record<DayKey, DayHours>;

export function defaultHours(): OpeningHours {
  const h = {} as OpeningHours;
  for (const d of DAYS) {
    h[d.key] = {
      open: d.key !== "sun",
      start: d.key === "sat" ? "08:00" : "06:00",
      end: d.key === "sat" ? "13:00" : "21:00",
    };
  }
  return h;
}

export function parseHours(v: unknown): OpeningHours {
  const base = defaultHours();
  if (v && typeof v === "object") {
    for (const d of DAYS) {
      const x = (v as Record<string, Partial<DayHours> | undefined>)[d.key];
      if (x)
        base[d.key] = {
          open: !!x.open,
          start: x.start ?? base[d.key].start,
          end: x.end ?? base[d.key].end,
        };
    }
  }
  return base;
}
