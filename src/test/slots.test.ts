import { describe, expect, it } from "vitest";
import { computeSlots, zonedToUtc } from "@/lib/slots";
import { defaultHours } from "@/lib/studio-hours";

const tz = "America/Sao_Paulo"; // UTC-3
const hours = {
  ...defaultHours(),
  wed: { open: true, start: "08:00", end: "10:00" },
  sun: { open: false, start: "08:00", end: "12:00" },
};
const base = {
  timeZone: tz,
  hours,
  durationMinutes: 60,
  busy: [],
  now: new Date("2026-01-01T00:00:00Z"),
};

describe("computeSlots", () => {
  it("offers only times inside opening hours where the session ends by closing", () => {
    const s = computeSlots({ ...base, date: "2026-12-02" }); // Wednesday
    expect(s).toEqual([
      "2026-12-02T11:00:00.000Z",
      "2026-12-02T11:30:00.000Z",
      "2026-12-02T12:00:00.000Z",
    ]);
  });
  it("offers nothing on a closed day", () => {
    expect(computeSlots({ ...base, date: "2026-12-06" })).toEqual([]);
  });
  it("skips times that overlap the trainer's existing sessions", () => {
    const busy = [
      { start: zonedToUtc("2026-12-02", "08:30", tz), end: zonedToUtc("2026-12-02", "09:00", tz) },
    ];
    expect(computeSlots({ ...base, date: "2026-12-02", busy })).toEqual([
      "2026-12-02T12:00:00.000Z",
    ]);
  });
  it("skips times already in the past", () => {
    const s = computeSlots({ ...base, date: "2026-12-02", now: new Date("2026-12-02T11:15:00Z") });
    expect(s).toEqual(["2026-12-02T11:30:00.000Z", "2026-12-02T12:00:00.000Z"]);
  });
});
