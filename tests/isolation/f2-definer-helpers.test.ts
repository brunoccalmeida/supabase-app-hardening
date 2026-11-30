import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, test } from "vitest";
import { studioA, studioB } from "../../scripts/seed/data";
import { signedIn } from "./clients";

// docs/AUDIT_REPORT.md, F-2: the SECURITY DEFINER helpers used inside the RLS policies lived
// in an exposed schema, so any signed-in user could call them through /rest/v1/rpc. They now
// live in `private`, which the Data API does not expose.
const helpers = [
  { name: "is_studio_owner", args: { _studio_id: studioB.id } },
  { name: "is_studio_member", args: { _studio_id: studioB.id } },
  { name: "trainer_has_client", args: { _client_id: studioB.clients[0]!.id } },
];

let ownerA: SupabaseClient;
let trainerA: SupabaseClient;

beforeAll(async () => {
  ownerA = await signedIn(studioA.owner);
  trainerA = await signedIn(studioA.trainer);
});

describe("F-2: SECURITY DEFINER helpers are not callable through the Data API", () => {
  for (const helper of helpers) {
    // PGRST202: no such function in the exposed schemas.
    test(`a signed-in user cannot call ${helper.name}`, async () => {
      const { data, error } = await ownerA.rpc(helper.name, helper.args);
      expect(error?.code, `${helper.name} answered ${JSON.stringify(data)}`).toBe("PGRST202");
    });

    // PGRST106: the schema asked for in the Content-Profile header is not exposed.
    test(`a signed-in user cannot reach ${helper.name} by naming its schema`, async () => {
      const { data, error } = await ownerA.schema("private").rpc(helper.name, helper.args);
      expect(error?.code, `${helper.name} answered ${JSON.stringify(data)}`).toBe("PGRST106");
    });
  }
});

// The policies still call the helpers with the user's own rights. Each read below is allowed
// only through one helper, so a helper the policies can no longer run fails here; the
// cross-studio matrix alone would not notice, since it only checks what stays hidden.
describe("F-2: the RLS policies still run the helpers", () => {
  const ids = (rows: { id: string }[] | null) => (rows ?? []).map((row) => row.id).sort();
  const seedClients = studioA.clients.map((client) => client.id);

  test("owner A reads every client of studio A (is_studio_owner)", async () => {
    const { data, error } = await ownerA.from("clients").select("id").in("id", seedClients);
    expect(error).toBeNull();
    expect(ids(data)).toEqual([...seedClients].sort());
  });

  test("trainer A reads the services of studio A (is_studio_member)", async () => {
    const seedServices = studioA.services.map((service) => service.id);
    const { data, error } = await trainerA.from("services").select("id").in("id", seedServices);
    expect(error).toBeNull();
    expect(ids(data)).toEqual([...seedServices].sort());
  });

  test("trainer A reads only the clients they train (trainer_has_client)", async () => {
    const trained = studioA.appointments
      .filter((appointment) => appointment.trainer === "trainer")
      .map((appointment) => appointment.clientId);
    const { data, error } = await trainerA.from("clients").select("id").in("id", seedClients);
    expect(error).toBeNull();
    expect(ids(data)).toEqual([...new Set(trained)].sort());
  });
});
