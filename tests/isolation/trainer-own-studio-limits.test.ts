import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { studioA, studioB } from "../../scripts/seed/data";
import { observer, rowsIn, signedIn } from "./clients";

// docs/THREAT_MODEL.md, row 2.3: inside their own studio, a trainer changes only an appointment's
// notes and moves it between booked and completed; they cannot change its other fields, cancel or
// restore it, or change their own role. The cross-studio tests act only on studio B, so these
// rules had no test.
//
// What stops each write: the trigger check_appointment_write for the appointment's fields and
// status; for trainer_id and studio_id also the UPDATE policy's WITH CHECK (trainer_id =
// auth.uid() and membership of the new studio) and the trainer's SELECT policy, which an UPDATE
// that reads columns also checks against the new row (PostgreSQL 17, CREATE POLICY, table 298,
// note a: https://www.postgresql.org/docs/17/sql-createpolicy.html), and for studio_id the F-1
// foreign keys; for the role, only the absence of an UPDATE policy on studio_members, since the
// local stack's default privileges give authenticated UPDATE on it (docs/AUDIT_REPORT.md,
// Limitations).
const appointmentId = "a0000000-0000-4000-8000-0000000a2301";

const fixture = {
  id: appointmentId,
  studio_id: studioA.id,
  client_id: studioA.clients[0]!.id,
  service_id: studioA.services[0]!.id,
  trainer_id: studioA.trainer.id,
  starts_at: "2027-02-01T09:00:00+00:00",
  duration_minutes: 60,
  status: "booked",
  notes: "row 2.3 fixture",
};

let trainerA: SupabaseClient;

async function removeAppointment(): Promise<void> {
  const { error } = await observer.from("appointments").delete().eq("id", appointmentId);
  if (error) throw new Error(`cleanup failed: ${error.message}`);
}

// Each test starts from the same row, as the observer wrote it. Its week holds no seeded
// appointment and is not the empty week tests/e2e/appointment.spec.ts relies on.
async function plantAppointment(status: string): Promise<void> {
  await removeAppointment();
  const { error } = await observer.from("appointments").insert({ ...fixture, status });
  if (error) throw new Error(`fixture insert failed: ${error.message}`);
}

// The fields the tests compare, as the database holds them; updated_at is left out because a
// refused write cannot change it and an allowed one always does.
async function appointmentInDatabase() {
  const { data, error } = await observer
    .from("appointments")
    .select(
      "id, studio_id, client_id, service_id, trainer_id, starts_at, duration_minutes, status, notes",
    )
    .eq("id", appointmentId)
    .single();
  if (error) throw new Error(`observer could not read the appointment: ${error.message}`);
  return data;
}

beforeAll(async () => {
  trainerA = await signedIn(studioA.trainer);
});

afterAll(removeAppointment);

describe("row 2.3: a trainer edits only notes and status of their own appointment", () => {
  beforeEach(() => plantAppointment("booked"));

  // Positive control: the refusals below are not just a trainer who cannot update at all.
  test("trainer A can change the notes and mark their appointment completed", async () => {
    await trainerA
      .from("appointments")
      .update({ notes: "changed by trainer A", status: "completed" })
      .eq("id", appointmentId);

    expect(await appointmentInDatabase()).toEqual({
      ...fixture,
      notes: "changed by trainer A",
      status: "completed",
    });
  });

  const otherFields: [string, Record<string, unknown>][] = [
    ["client", { client_id: studioA.clients[1]!.id }],
    ["service", { service_id: studioA.services[1]!.id }],
    ["start time", { starts_at: "2027-02-01T11:00:00+00:00" }],
    ["duration", { duration_minutes: 90 }],
    ["trainer", { trainer_id: studioA.owner.id }],
    ["studio", { studio_id: studioB.id }],
  ];

  test.each(otherFields)("trainer A cannot change the %s", async (_field, change) => {
    expect(await appointmentInDatabase()).toEqual(fixture);

    await trainerA.from("appointments").update(change).eq("id", appointmentId);

    expect(await appointmentInDatabase()).toEqual(fixture);
  });

  test("trainer A cannot cancel their appointment", async () => {
    expect(await appointmentInDatabase()).toEqual(fixture);

    await trainerA.from("appointments").update({ status: "cancelled" }).eq("id", appointmentId);

    expect(await appointmentInDatabase()).toEqual(fixture);
  });
});

describe("row 2.3: a trainer cannot restore a cancelled appointment", () => {
  beforeEach(() => plantAppointment("cancelled"));

  test("trainer A cannot move a cancelled appointment back to booked", async () => {
    const cancelled = { ...fixture, status: "cancelled" };
    expect(await appointmentInDatabase()).toEqual(cancelled);

    await trainerA.from("appointments").update({ status: "booked" }).eq("id", appointmentId);

    expect(await appointmentInDatabase()).toEqual(cancelled);
  });
});

describe("row 2.3: a trainer cannot change their own role", () => {
  const ownRow = { studio_id: studioA.id, user_id: studioA.trainer.id };

  test("trainer A cannot make themselves owner of studio A", async () => {
    expect(await rowsIn("studio_members", ownRow)).toMatchObject([{ role: "trainer" }]);

    await trainerA.from("studio_members").update({ role: "owner" }).match(ownRow);

    expect(await rowsIn("studio_members", ownRow)).toMatchObject([{ role: "trainer" }]);
  });
});
