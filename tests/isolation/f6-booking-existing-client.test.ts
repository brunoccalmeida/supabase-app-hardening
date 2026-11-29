// F-6 (docs/AUDIT_REPORT.md): createBooking, which writes with the secret key, filed a
// public booking under the studio's existing client whose e-mail matches, case-insensitively,
// with nothing proving the visitor owns that address.
import { afterAll, beforeAll, expect, test } from "vitest";
import { studioA } from "../../scripts/seed/data";
import { expectNoRows, rowsIn, signedIn } from "./clients";
import {
  activeAppointments,
  book,
  freeSlots,
  newVisitorIp,
  removeOnlineBookings,
  upcomingWeekday,
} from "./public-booking";

const clientNamed = (name: string) => {
  const client = studioA.clients.find((c) => c.name === name);
  if (!client) throw new Error(`seed changed: studio A has no ${name}`);
  return client;
};
const casey = clientNamed("Casey Client");
// Owner A's client: trainer A has no appointment with Jordan in the seed.
const jordan = clientNamed("Jordan Client");

const date = upcomingWeekday(0);
let caseySlot: string;
let jordanSlot: string;

beforeAll(async () => {
  await removeOnlineBookings();
  const [first, second] = await freeSlots(date);
  if (!first || !second) throw new Error(`fewer than 2 free slots for trainer A on ${date}`);
  caseySlot = first;
  jordanSlot = second;
});

afterAll(removeOnlineBookings);

test("an anonymous booking with an existing client's e-mail is not filed under that client", async () => {
  await book(
    date,
    caseySlot,
    { name: "Not Casey", email: casey.email.toUpperCase(), phone: "555-9999" },
    { ip: newVisitorIp() },
  );

  const [booking, ...others] = await activeAppointments(caseySlot, 1);
  if (!booking) throw new Error(`the booking at ${caseySlot} was not written`);
  expect(others).toEqual([]);
  expect(booking.client_id).not.toBe(casey.id);
  expect(await rowsIn("clients", { id: booking.client_id })).toEqual([
    expect.objectContaining({ name: "Not Casey", source: "online" }),
  ]);
});

test("an anonymous booking with an existing client's e-mail does not let the booked trainer read that client", async () => {
  const trainer = await signedIn(studioA.trainer);
  expectNoRows(await trainer.from("clients").select("id").eq("id", jordan.id));

  await book(
    date,
    jordanSlot,
    { name: "Not Jordan", email: jordan.email, phone: "555-9998" },
    { ip: newVisitorIp() },
  );
  expect(await activeAppointments(jordanSlot, 1)).toHaveLength(1);

  expectNoRows(await trainer.from("clients").select("id, notes").eq("id", jordan.id));
});
