// F-8 (docs/AUDIT_REPORT.md): nothing limited how many bookings one anonymous visitor made,
// so a script repeating the booking page's two calls filled a studio's online calendar. The
// report filled the whole 60-day window in about a minute; one trainer's day (30 slots of
// the 30-minute service) shows the same gap in about a second. Fixed by a per-visitor rate
// limit on createBooking: 5 bookings per client IP per rolling hour.
import { afterAll, beforeAll, expect, test } from "vitest";
import { anonClient } from "./clients";
import {
  activeAppointments,
  book,
  freeSlots,
  newVisitorIp,
  removeOnlineBookings,
  TEST_DOMAIN,
  upcomingWeekday,
} from "./public-booking";

const LIMIT_PER_VISITOR = 5;

const date = upcomingWeekday(2);
let offered: string[];

const bookedAt = async (slots: string[]) => {
  const times = new Set(slots.map((s) => new Date(s).getTime()));
  return (await activeAppointments(`${date}T00:00:00.000Z`, 24 * 60)).filter((a) =>
    times.has(new Date(a.starts_at).getTime()),
  );
};

beforeAll(async () => {
  await removeOnlineBookings();
  offered = await freeSlots(date);
  if (offered.length <= LIMIT_PER_VISITOR + 1) {
    throw new Error(`too few free slots on ${date}: ${offered.length}`);
  }
});

afterAll(removeOnlineBookings);

test("one anonymous visitor's burst of bookings stops at the per-visitor limit", async () => {
  const ip = newVisitorIp();
  // One request at a time, as the report's script: the gap is the missing limit, not a race.
  for (const [i, startsAt] of offered.entries()) {
    await book(
      date,
      startsAt,
      { name: `Fake ${i}`, email: `f8.fake${i}@${TEST_DOMAIN}`, phone: "555-0000" },
      { ip },
    );
  }

  expect(await bookedAt(offered)).toHaveLength(LIMIT_PER_VISITOR);
});

test("another visitor can still book after one visitor reached the limit", async () => {
  const flooder = newVisitorIp();
  const free = await freeSlots(date);
  const [own, ...rest] = free;
  if (!own || rest.length < LIMIT_PER_VISITOR + 1) {
    throw new Error(`too few free slots left on ${date}: ${free.length}`);
  }
  for (const [i, startsAt] of rest.slice(0, LIMIT_PER_VISITOR + 1).entries()) {
    await book(
      date,
      startsAt,
      { name: `Flood ${i}`, email: `f8.flood${i}@${TEST_DOMAIN}`, phone: "555-0000" },
      { ip: flooder },
    );
  }

  await book(
    date,
    own,
    { name: "Real Visitor", email: `f8.real@${TEST_DOMAIN}`, phone: "555-0001" },
    { ip: newVisitorIp() },
  );

  expect(await bookedAt([own])).toHaveLength(1);
});

test("an anonymous caller cannot use up a visitor's limit through the Data API", async () => {
  const ip = newVisitorIp();
  const anon = anonClient();
  for (let i = 0; i < LIMIT_PER_VISITOR; i++) {
    await anon.rpc("claim_booking_attempt", { p_client_ip: ip });
  }
  const [slot] = await freeSlots(date);
  if (!slot) throw new Error(`no free slot left on ${date}`);

  await book(
    date,
    slot,
    { name: "Real Visitor", email: `f8.rpc@${TEST_DOMAIN}`, phone: "555-0003" },
    { ip },
  );

  expect(await bookedAt([slot])).toHaveLength(1);
});
