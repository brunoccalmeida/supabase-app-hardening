// F-7 (docs/AUDIT_REPORT.md): createBooking reads the trainer's free slots and then inserts,
// and no database constraint forbids two active appointments of one trainer at the same
// time, so bookings sent at the same moment can all take one slot.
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

// The report saw 3 of 5 parallel requests win; 10 makes a lost race unlikely enough that
// the test does not pass by chance while the defect is open.
const PARALLEL = 10;
const date = upcomingWeekday(1);
let slot: string;

// The burst runs in the hook: with no booking at all the body's assertion would fail too
// and count as an expected fail, so a broken call fails the file here instead.
beforeAll(async () => {
  await removeOnlineBookings();
  const [first] = await freeSlots(date);
  if (!first) throw new Error(`no free slot for studio A's trainer on ${date}`);
  slot = first;
  await Promise.all(
    Array.from({ length: PARALLEL }, (_, i) =>
      book(date, slot, {
        name: `Racer ${i}`,
        email: `f7.racer${i}@${TEST_DOMAIN}`,
        phone: "555-0000",
      }),
    ),
  );
  if ((await activeAppointments(slot, 1)).length === 0) {
    throw new Error(`none of ${PARALLEL} bookings for ${slot} became an appointment`);
  }
});

afterAll(removeOnlineBookings);

knownIssue(
  "KI-5",
  "bookings sent at the same moment for one free slot leave exactly one active appointment",
  async () => {
    expect(await activeAppointments(slot, 1)).toHaveLength(1);
  },
);
