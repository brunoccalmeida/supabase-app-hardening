// F-8 (docs/AUDIT_REPORT.md), first layer of the fix: createBooking refuses a booking with no
// Cloudflare Turnstile token, since the widget alone does not stop a script that posts straight
// to the endpoint (https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).
// The suite runs with Cloudflare's always-pass test secret key, which accepted any token when
// tried (2026-11-28: "forged.token" answered success: true), so a token that validation rejects
// is covered by the unit test of verifyTurnstile, src/lib/booking-guard.server.test.ts.
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import {
  activeAppointments,
  book,
  freeSlots,
  newVisitorIp,
  removeOnlineBookings,
  TEST_DOMAIN,
  upcomingWeekday,
} from "./public-booking";

const date = upcomingWeekday(3);
const visitor = { name: "Bot Check", email: `f8.bot@${TEST_DOMAIN}`, phone: "555-0002" };
let slot: string;

beforeAll(async () => {
  const [first] = await freeSlots(date);
  if (!first) throw new Error(`no free slot for studio A's trainer on ${date}`);
  slot = first;
});

beforeEach(removeOnlineBookings);
afterAll(removeOnlineBookings);

test("a booking without a Turnstile token is not written", async () => {
  await book(date, slot, visitor, { ip: newVisitorIp(), turnstileToken: null });

  expect(await activeAppointments(slot, 1)).toEqual([]);
});

test("a booking with a Turnstile token is written", async () => {
  await book(date, slot, visitor, { ip: newVisitorIp() });

  expect(await activeAppointments(slot, 1)).toHaveLength(1);
});
