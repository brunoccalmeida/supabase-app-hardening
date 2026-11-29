import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { studioA, studioB } from "../../scripts/seed/data";
import { observer, rowsIn, signedIn } from "./clients";

// docs/AUDIT_REPORT.md, F-1: the policies check the appointment's studio, not that its
// service and client belong to that same studio.
const appointmentId = "a0000000-0000-4000-8000-0000000a0f01";

let ownerA: SupabaseClient;

beforeAll(async () => {
  ownerA = await signedIn(studioA.owner);
});

// Also before: a row left by an interrupted run would make the insert tests fail for the
// wrong reason, or the update test start from a row it did not create.
async function removeAppointment(): Promise<void> {
  const { error } = await observer.from("appointments").delete().eq("id", appointmentId);
  if (error) throw new Error(`cleanup failed: ${error.message}`);
}

beforeEach(removeAppointment);
afterEach(removeAppointment);

function bookInStudioA(serviceId: string, clientId: string) {
  return ownerA.from("appointments").insert({
    id: appointmentId,
    studio_id: studioA.id,
    service_id: serviceId,
    client_id: clientId,
    trainer_id: studioA.owner.id,
    starts_at: "2026-12-10T10:00:00Z",
  });
}

describe("F-1: an appointment references only its own studio's service and client", () => {
  test("owner A cannot book studio B's service in studio A", async () => {
    await bookInStudioA(studioB.services[0]!.id, studioA.clients[0]!.id);
    expect(await rowsIn("appointments", { id: appointmentId })).toEqual([]);
  });

  test("owner A cannot book studio B's client in studio A", async () => {
    await bookInStudioA(studioA.services[0]!.id, studioB.clients[0]!.id);
    expect(await rowsIn("appointments", { id: appointmentId })).toEqual([]);
  });

  test("owner A cannot move a studio A appointment to studio B's service or client", async () => {
    const { error } = await bookInStudioA(studioA.services[0]!.id, studioA.clients[0]!.id);
    if (error) throw new Error(`setup insert failed: ${error.message}`);

    await ownerA
      .from("appointments")
      .update({ service_id: studioB.services[0]!.id })
      .eq("id", appointmentId);
    await ownerA
      .from("appointments")
      .update({ client_id: studioB.clients[0]!.id })
      .eq("id", appointmentId);

    const { data, error: readError } = await observer
      .from("appointments")
      .select("service_id, client_id")
      .eq("id", appointmentId)
      .single();
    if (readError) throw new Error(`read failed: ${readError.message}`);
    expect(data).toEqual({
      service_id: studioA.services[0]!.id,
      client_id: studioA.clients[0]!.id,
    });
  });
});
