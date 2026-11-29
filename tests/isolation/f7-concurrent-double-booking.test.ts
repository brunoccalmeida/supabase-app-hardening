// F-7 (docs/AUDIT_REPORT.md): createBooking reads the trainer's free slots and then inserts,
// so only the database can stop bookings sent at the same moment from all taking one slot:
// the appointments_no_trainer_overlap exclusion constraint, with a per-trainer lock that
// queues the writes so one wins and the rest get "that time was just taken".
import { beforeAll, afterAll, expect, test } from "vitest";
import {
  activeAppointments,
  book,
  freeSlots,
  newVisitorIp,
  removeOnlineBookings,
  TEST_DOMAIN,
  upcomingWeekday,
} from "./public-booking";
import { rowsIn } from "./clients";
import { resultOf } from "./server-fn";

// The report saw 3 of 5 parallel requests win before the fix; 10 makes the race likely.
const PARALLEL = 10;
const TAKEN = "Sorry, that time was just taken. Please pick another slot.";
const date = upcomingWeekday(1);
let slot: string;
let results: { ok: boolean; error?: string }[];

beforeAll(async () => {
  await removeOnlineBookings();
  const [first] = await freeSlots(date);
  if (!first) throw new Error(`no free slot for studio A's trainer on ${date}`);
  slot = first;
  const replies = await Promise.all(
    Array.from({ length: PARALLEL }, (_, i) =>
      // One visitor each, as in the report: the race is between visitors, not one visitor's burst.
      book(
        date,
        slot,
        { name: `Racer ${i}`, email: `f7.racer${i}@${TEST_DOMAIN}`, phone: "555-0000" },
        { ip: newVisitorIp() },
      ),
    ),
  );
  results = replies.map((r) => resultOf<{ ok: boolean; error?: string }>(r));
});

afterAll(removeOnlineBookings);

test("bookings sent at the same moment for one free slot leave exactly one active appointment", async () => {
  expect(await activeAppointments(slot, 1)).toHaveLength(1);
});

test("every booking that loses the slot is told the time was just taken", () => {
  expect(results.filter((r) => r.ok)).toHaveLength(1);
  expect(results.filter((r) => !r.ok).map((r) => r.error)).toEqual(Array(PARALLEL - 1).fill(TAKEN));
});

test("a booking that loses the slot leaves no client record behind", async () => {
  const racers = await Promise.all(
    Array.from({ length: PARALLEL }, (_, i) =>
      rowsIn("clients", { email: `f7.racer${i}@${TEST_DOMAIN}` }),
    ),
  );
  expect(racers.flat()).toHaveLength(1);
});
