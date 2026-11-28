// F-6 (docs/AUDIT_REPORT.md): createBooking, which writes with the secret key, files a
// public booking under the studio's existing client whose e-mail matches, case-insensitively,
// with nothing proving the visitor owns that address.
import { afterAll, beforeAll, expect } from "vitest";
import { studioA } from "../../scripts/seed/data";
import {
  activeAppointments,
  book,
  freeSlots,
  newVisitorIp,
  removeOnlineBookings,
  upcomingWeekday,
} from "./public-booking";
import { knownIssue } from "./known-issue";

const casey = studioA.clients.find((c) => c.name === "Casey Client");
if (!casey) throw new Error("seed changed: studio A has no Casey Client");

const date = upcomingWeekday(0);
let slot: string;

beforeAll(async () => {
  await removeOnlineBookings();
  const [first] = await freeSlots(date);
  if (!first) throw new Error(`no free slot for studio A's trainer on ${date}`);
  slot = first;
});

afterAll(removeOnlineBookings);

knownIssue(
  "KI-4",
  "an anonymous booking with an existing client's e-mail is not filed under that client",
  async () => {
    await book(
      date,
      slot,
      { name: "Not Casey", email: casey.email.toUpperCase(), phone: "555-9999" },
      { ip: newVisitorIp() },
    );

    const atSlot = await activeAppointments(slot, 1);
    expect(atSlot.filter((a) => a.client_id === casey.id)).toEqual([]);
  },
);
