// Threat model rows 1.7, T.3 and the privacy "Identifying" row (docs/THREAT_MODEL.md): the public
// booking functions read and write with the secret key, so RLS does not stand behind them; only
// the handlers keep them to public fields and to the studio named by the slug.
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { studioA, studioB } from "../../scripts/seed/data";
import { defaultHours } from "../../src/lib/studio-hours";
import { rowsIn } from "./clients";
import {
  book,
  freeSlots,
  newVisitorIp,
  removeOnlineBookings,
  TEST_DOMAIN,
  upcomingWeekday,
} from "./public-booking";
import { callServerFn, resultOf } from "./server-fn";

type PublicPage = {
  studio: Record<string, unknown> & { hours: unknown };
  services: unknown[];
  trainers: { id: string; name: string }[];
};

describe("getBookingPage returns only the studio's public fields (rows 1.7 and Identifying)", () => {
  let text: string;
  let page: PublicPage;

  beforeAll(async () => {
    const reply = await callServerFn("booking.functions.ts", "getBookingPage", "GET", {
      slug: studioA.slug,
    });
    text = reply.text;
    page = resultOf<PublicPage>(reply);
  });

  test("the page holds the studio's name, address, time zone and hours, and nothing else", () => {
    expect(Object.keys(page).sort()).toEqual(["services", "studio", "trainers"]);
    expect(Object.keys(page.studio).sort()).toEqual(["address", "hours", "name", "timezone"]);
    expect(page.studio).toMatchObject({
      name: studioA.name,
      address: studioA.address,
      timezone: studioA.timezone,
    });
    // toEqual, not toMatchObject, which would let extra keys inside hours through. The seed
    // stores defaultHours() as every studio's opening hours.
    expect(page.studio.hours).toEqual(defaultHours());
  });

  test("services carry only their ID, name and duration", () => {
    expect(page.services).toEqual(
      studioA.services
        .map((s) => ({ id: s.id, name: s.name, duration_minutes: s.durationMinutes }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    );
  });

  test("members carry only their user ID and display name", () => {
    // The owner's membership row has no display name in the seed, so the page shows the
    // studio's name for them (loadPublicPage in booking.server.ts).
    const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
    expect([...page.trainers].sort(byId)).toEqual(
      [
        { id: studioA.owner.id, name: studioA.name },
        { id: studioA.trainer.id, name: studioA.trainer.displayName },
      ].sort(byId),
    );
  });

  test("no e-mail address appears anywhere in the reply", () => {
    expect(text).not.toContain("@");
  });
});

describe("createBooking on studio A's page refuses studio B's trainer or service (row T.3)", () => {
  // The handler's own refusal: the trainer or service is not found in the slug's studio, so no
  // slot is free. A refusal by the database instead ends in "Booking failed".
  const refused = {
    ok: false,
    error: "Sorry, that time was just taken. Please pick another slot.",
  };
  const date = upcomingWeekday(1);
  let slot: string;

  beforeAll(async () => {
    const [first] = await freeSlots(date);
    if (!first) throw new Error(`no free slot for trainer A on ${date}`);
    slot = first;
  });

  beforeEach(removeOnlineBookings);
  afterAll(removeOnlineBookings);

  // Nothing written in either studio: no appointment at the slot, no client with the e-mail.
  async function expectNothingWritten(email: string) {
    expect(await rowsIn("appointments", { starts_at: slot, notes: "Booked online" })).toEqual([]);
    expect(await rowsIn("clients", { email })).toEqual([]);
  }

  test("studio B's trainer is refused and nothing is written", async () => {
    const email = `t3-trainer@${TEST_DOMAIN}`;
    const reply = await book(
      date,
      slot,
      { name: "Cross Trainer", email, phone: "555-0301" },
      { ip: newVisitorIp(), trainerId: studioB.trainer.id },
    );

    expect(resultOf(reply)).toEqual(refused);
    await expectNothingWritten(email);
  });

  test("studio B's service is refused and nothing is written", async () => {
    const email = `t3-service@${TEST_DOMAIN}`;
    const reply = await book(
      date,
      slot,
      { name: "Cross Service", email, phone: "555-0302" },
      { ip: newVisitorIp(), serviceId: studioB.services[0]!.id },
    );

    expect(resultOf(reply)).toEqual(refused);
    await expectNothingWritten(email);
  });
});
