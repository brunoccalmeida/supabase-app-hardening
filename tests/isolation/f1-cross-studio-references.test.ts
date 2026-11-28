import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeAll, describe, expect } from "vitest";
import { studioA, studioB } from "../../scripts/seed/data";
import { observer, rowsIn, signedIn } from "./clients";
import { knownIssue } from "./known-issue";

// docs/AUDIT_REPORT.md, F-1: the policies check the appointment's studio, not that its
// service and client belong to that same studio.
const appointmentId = "a0000000-0000-4000-8000-0000000a0f01";

let ownerA: SupabaseClient;

beforeAll(async () => {
  ownerA = await signedIn(studioA.owner);
});

afterEach(async () => {
  const { error } = await observer.from("appointments").delete().eq("id", appointmentId);
  if (error) throw new Error(`cleanup failed: ${error.message}`);
});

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
  knownIssue("KI-1", "owner A cannot book studio B's service in studio A", async () => {
    await bookInStudioA(studioB.services[0]!.id, studioA.clients[0]!.id);
    expect(await rowsIn("appointments", { id: appointmentId })).toEqual([]);
  });

  knownIssue("KI-1", "owner A cannot book studio B's client in studio A", async () => {
    await bookInStudioA(studioA.services[0]!.id, studioB.clients[0]!.id);
    expect(await rowsIn("appointments", { id: appointmentId })).toEqual([]);
  });
});
