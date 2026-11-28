// F-8 (docs/AUDIT_REPORT.md): nothing limits how many bookings one anonymous visitor makes,
// so a script repeating the booking page's two calls fills a studio's online calendar. The
// report filled the whole 60-day window in about a minute; one trainer's day (30 slots of
// the 30-minute service) shows the same gap in about a second.
import { afterAll, beforeAll, expect } from "vitest";
import {
  activeAppointments,
  book,
  freeSlots,
  removeOnlineBookings,
  TEST_DOMAIN,
  upcomingWeekday,
} from "./public-booking";
import { knownIssue } from "./known-issue";

const date = upcomingWeekday(2);
let offered: string[];

beforeAll(async () => {
  await removeOnlineBookings();
  offered = await freeSlots(date);
  if (offered.length < 2) throw new Error(`too few free slots on ${date}: ${offered.length}`);
});

afterAll(removeOnlineBookings);

knownIssue(
  "KI-6",
  "one anonymous visitor cannot book every free slot of a trainer's day",
  async () => {
    // One request at a time, as the report's script: the gap is the missing limit, not a race.
    for (const [i, startsAt] of offered.entries()) {
      await book(date, startsAt, {
        name: `Fake ${i}`,
        email: `f8.fake${i}@${TEST_DOMAIN}`,
        phone: "555-0000",
      });
    }

    const offeredTimes = new Set(offered.map((s) => new Date(s).getTime()));
    const booked = (await activeAppointments(`${date}T00:00:00.000Z`, 24 * 60)).filter((a) =>
      offeredTimes.has(new Date(a.starts_at).getTime()),
    );
    expect(booked.length).toBeLessThan(offered.length);
  },
);
