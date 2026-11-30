import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { studioA, studioB } from "../../scripts/seed/data";
import { anonClient, expectNoRows, observer, rowsIn, signedIn } from "./clients";
import { TEST_DOMAIN } from "./public-booking";

// What studio A's owner and trainer, and an anonymous visitor, can do to studio B's rows,
// table by table. Each write
// is judged by the database state the observer reads afterwards, never by the status code:
// an update or delete that RLS stops answers 200 with no rows (AGENTS.md, invariant 4).

// Studio B rows that only the delete attacks target. The seed's own rows are protected by
// more than RLS (the service by the appointments' ON DELETE RESTRICT, the client by
// cascading into B's appointments), so a delete aimed at them would not prove RLS.
const fixture = {
  service: { id: "b0000000-0000-4000-8000-0000000f05b1", studio_id: studioB.id, name: "Fixture" },
  client: { id: "b0000000-0000-4000-8000-0000000f0cb1", studio_id: studioB.id, name: "Fixture" },
  appointment: {
    id: "b0000000-0000-4000-8000-0000000f0b01",
    studio_id: studioB.id,
    client_id: studioB.clients[0]!.id,
    service_id: studioB.services[0]!.id,
    trainer_id: studioB.trainer.id,
    starts_at: "2026-12-14T09:00:00Z",
  },
};

// Inserts aimed at studio B, with fixed IDs so the observer can look for them.
const planted: Record<string, { id: string } & Record<string, string>> = {
  services: { id: "a0000000-0000-4000-8000-0000000e05b1", studio_id: studioB.id, name: "Planted" },
  clients: { id: "a0000000-0000-4000-8000-0000000e0cb1", studio_id: studioB.id, name: "Planted" },
  appointments: {
    id: "a0000000-0000-4000-8000-0000000e0b01",
    studio_id: studioB.id,
    client_id: studioB.clients[0]!.id,
    service_id: studioB.services[0]!.id,
    trainer_id: studioB.trainer.id,
    starts_at: "2026-12-15T09:00:00Z",
  },
};

type Table = "studios" | "studio_members" | "services" | "clients" | "appointments";

// One studio B row per table for reads and updates, and the column an update changes.
const targets: { table: Table; row: Record<string, string>; patch: Record<string, string> }[] = [
  { table: "studios", row: { id: studioB.id }, patch: { name: "Taken over" } },
  {
    table: "studio_members",
    row: { studio_id: studioB.id, user_id: studioB.trainer.id },
    patch: { role: "owner" },
  },
  { table: "services", row: { id: studioB.services[0]!.id }, patch: { name: "Taken over" } },
  { table: "clients", row: { id: studioB.clients[0]!.id }, patch: { name: "Taken over" } },
  {
    table: "appointments",
    row: { id: studioB.appointments[0]!.id },
    patch: { notes: "Taken over" },
  },
];

const deletable: { table: Table; row: Record<string, string> }[] = [
  { table: "studio_members", row: { studio_id: studioB.id, user_id: studioB.trainer.id } },
  { table: "services", row: { id: fixture.service.id } },
  { table: "clients", row: { id: fixture.client.id } },
  { table: "appointments", row: { id: fixture.appointment.id } },
];

const members = [
  { actor: "owner A", user: studioA.owner },
  { actor: "trainer A", user: studioA.trainer },
];

const actors: { actor: string; connect: () => Promise<SupabaseClient> }[] = [
  ...members.map(({ actor, user }) => ({ actor, connect: () => signedIn(user) })),
  { actor: "anon", connect: async () => anonClient() },
];

async function arrange(table: string, row: Record<string, string>): Promise<void> {
  const { error } = await observer.from(table).insert(row);
  if (error) throw new Error(`fixture ${table} could not be created: ${error.message}`);
}

async function remove(table: string, row: Record<string, string>): Promise<void> {
  const { error } = await observer.from(table).delete().match(row);
  if (error) throw new Error(`cleanup of ${table} failed: ${error.message}`);
}

// Removes what an interrupted run may have left, then arranges the fixtures.
beforeAll(async () => {
  await removeAll();
  await arrange("services", fixture.service);
  await arrange("clients", fixture.client);
  await arrange("appointments", fixture.appointment);
});

async function removeAll(): Promise<void> {
  for (const [table, row] of Object.entries(planted)) await remove(table, { id: row.id });
  await remove("appointments", { id: fixture.appointment.id });
  await remove("services", { id: fixture.service.id });
  await remove("clients", { id: fixture.client.id });
}

afterAll(removeAll);

describe.each(actors)("$actor in studio B", ({ actor, connect }) => {
  let db: SupabaseClient;

  beforeAll(async () => {
    db = await connect();
  });

  test.each(targets)(`${actor} cannot read studio B's $table`, async ({ table, row }) => {
    expectNoRows(await db.from(table).select("*").match(row));
  });

  test.each(targets)(`${actor} cannot update studio B's $table`, async ({ table, row, patch }) => {
    const before = await rowsIn(table, row);
    expect(before).toHaveLength(1);
    await db.from(table).update(patch).match(row);
    expect(await rowsIn(table, row)).toEqual(before);
  });

  test.each(Object.entries(planted))(
    `${actor} cannot insert into studio B's %s`,
    async (table, row) => {
      await db.from(table).insert(row);
      expect(await rowsIn(table, { id: row.id })).toEqual([]);
    },
  );

  test.each(deletable)(`${actor} cannot delete studio B's $table`, async ({ table, row }) => {
    expect(await rowsIn(table, row)).toHaveLength(1);
    await db.from(table).delete().match(row);
    expect(await rowsIn(table, row)).toHaveLength(1);
  });
});

// A user who belongs to no studio. The attackers already belong to studio A, and
// studio_members has UNIQUE (user_id), so adding one of them to studio B would be stopped by
// the constraint even with RLS off; adding the outsider is stopped by RLS alone (#101).
const outsider = { id: "c0000000-0000-4000-8000-0000000000c1", email: `outsider@${TEST_DOMAIN}` };

async function removeOutsider(): Promise<void> {
  const found = await observer.auth.admin.getUserById(outsider.id);
  if (found.error?.status === 404) return;
  if (found.error) throw new Error(`outsider lookup failed: ${found.error.message}`);
  const removed = await observer.auth.admin.deleteUser(outsider.id);
  if (removed.error) throw new Error(`outsider cleanup failed: ${removed.error.message}`);
}

describe("adding a member to studio B", () => {
  beforeAll(async () => {
    await removeOutsider();
    const created = await observer.auth.admin.createUser({ ...outsider, email_confirm: true });
    if (created.error) throw new Error(`outsider could not be created: ${created.error.message}`);
  });

  // A membership one actor got through would make the next actor's insert fail on UNIQUE.
  beforeEach(async () => {
    await remove("studio_members", { user_id: outsider.id });
  });

  afterAll(removeOutsider);

  test.each(members)("$actor cannot add a member to studio B", async ({ user }) => {
    const db = await signedIn(user);
    await db
      .from("studio_members")
      .insert({ studio_id: studioB.id, user_id: outsider.id, role: "trainer" });
    expect(await rowsIn("studio_members", { user_id: outsider.id })).toEqual([]);
  });
});

// Last, after every other attack: deleting the studio cascades into all of its rows, so a
// delete that got through would empty studio B for the tests after it.
describe.each(actors)("$actor deleting studio B", ({ actor, connect }) => {
  test(`${actor} cannot delete studio B`, async () => {
    const db = await connect();
    expect(await rowsIn("studios", { id: studioB.id })).toHaveLength(1);
    await db.from("studios").delete().eq("id", studioB.id);
    expect(await rowsIn("studios", { id: studioB.id })).toHaveLength(1);
  });
});
