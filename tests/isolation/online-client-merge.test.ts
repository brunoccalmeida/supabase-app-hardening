// #75 (F-6 follow-up): every online booking gets its own client record, so a person who
// already is a client and books online ends up with two. merge_online_client moves the
// online record's appointments to the studio's existing client and deletes the online
// record, in one transaction; only the studio's owner can do it.
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeAll, beforeEach, expect, test } from "vitest";
import { studioA, studioB } from "../../scripts/seed/data";
import { anonClient, observer, rowsIn, signedIn } from "./clients";

const onlineClientId = "a0000000-0000-4000-8000-000000000c75";
const staffClientId = "a0000000-0000-4000-8000-000000000c76";
const appointmentId = "a0000000-0000-4000-8000-0000000a0a75";
const casey = studioA.clients[0]!;

let ownerA: SupabaseClient;

beforeAll(async () => {
  ownerA = await signedIn(studioA.owner);
});

// The appointment by its own ID: after a merge it belongs to a seeded client.
async function removeFixtures(): Promise<void> {
  const appointment = await observer.from("appointments").delete().eq("id", appointmentId);
  if (appointment.error) throw new Error(`cleanup failed: ${appointment.error.message}`);
  const clients = await observer.from("clients").delete().in("id", [onlineClientId, staffClientId]);
  if (clients.error) throw new Error(`cleanup failed: ${clients.error.message}`);
}

// An online record booked with trainer A, so trainer A can read it (trainer_has_client),
// and a staff record nobody booked.
async function insertFixtures(): Promise<void> {
  const clients = await observer.from("clients").insert([
    { id: onlineClientId, studio_id: studioA.id, name: "Online Casey", source: "online" },
    { id: staffClientId, studio_id: studioA.id, name: "Staff Sam", source: "staff" },
  ]);
  if (clients.error) throw new Error(`fixture clients: ${clients.error.message}`);
  const appointment = await observer.from("appointments").insert({
    id: appointmentId,
    studio_id: studioA.id,
    client_id: onlineClientId,
    service_id: studioA.services[0]!.id,
    trainer_id: studioA.trainer.id,
    starts_at: "2030-01-07T07:00:00Z",
    notes: "Booked online",
  });
  if (appointment.error) throw new Error(`fixture appointment: ${appointment.error.message}`);
}

beforeEach(async () => {
  await removeFixtures();
  await insertFixtures();
});
afterEach(removeFixtures);

const merge = (db: SupabaseClient, onlineId: string, intoId: string) =>
  db.rpc("merge_online_client", { p_online_client_id: onlineId, p_into_client_id: intoId });

// The online record and its appointment, as the database holds them.
async function expectNothingMerged(): Promise<void> {
  expect(await rowsIn("clients", { id: onlineClientId })).toHaveLength(1);
  expect(await rowsIn("appointments", { id: appointmentId })).toEqual([
    expect.objectContaining({ client_id: onlineClientId }),
  ]);
}

test("owner A merges an online record into an existing client of studio A", async () => {
  await merge(ownerA, onlineClientId, casey.id);

  expect(await rowsIn("appointments", { id: appointmentId })).toEqual([
    expect.objectContaining({ client_id: casey.id }),
  ]);
  expect(await rowsIn("clients", { id: onlineClientId })).toEqual([]);
});

test("trainer A cannot merge an online record they can read", async () => {
  const trainerA = await signedIn(studioA.trainer);
  const { data } = await trainerA.from("clients").select("id").eq("id", onlineClientId);
  expect(data).toHaveLength(1);

  await merge(trainerA, onlineClientId, casey.id);

  await expectNothingMerged();
});

test("an anonymous visitor cannot merge an online record", async () => {
  await merge(anonClient(), onlineClientId, casey.id);

  await expectNothingMerged();
});

test("owner B cannot merge studio A's online record", async () => {
  await merge(await signedIn(studioB.owner), onlineClientId, casey.id);

  await expectNothingMerged();
});

// Without the appointment, the composite foreign key (F-1) has nothing to check. What stops
// it: RLS hides studio B's client from owner A, and the function compares the studios.
test("owner A cannot merge an online record into studio B's client", async () => {
  const { error } = await observer.from("appointments").delete().eq("id", appointmentId);
  if (error) throw new Error(`setup delete failed: ${error.message}`);

  await merge(ownerA, onlineClientId, studioB.clients[0]!.id);

  expect(await rowsIn("clients", { id: onlineClientId })).toHaveLength(1);
});

test("owner A cannot merge a record staff created", async () => {
  await merge(ownerA, staffClientId, casey.id);

  expect(await rowsIn("clients", { id: staffClientId })).toHaveLength(1);
});

// Into itself, the move is a no-op and the delete would take the appointment with it.
test("owner A cannot merge an online record into itself", async () => {
  await merge(ownerA, onlineClientId, onlineClientId);

  await expectNothingMerged();
});
