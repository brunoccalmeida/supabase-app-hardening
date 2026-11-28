import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect } from "vitest";
import { studioA, studioB } from "../../scripts/seed/data";
import { signedIn } from "./clients";
import { knownIssue } from "./known-issue";

// docs/AUDIT_REPORT.md, F-2: the SECURITY DEFINER helpers used inside the RLS policies live
// in an exposed schema, so any signed-in user can call them through /rest/v1/rpc.
const helpers = [
  { name: "is_studio_owner", args: { _studio_id: studioB.id } },
  { name: "is_studio_member", args: { _studio_id: studioB.id } },
  { name: "trainer_has_client", args: { _client_id: studioB.clients[0]!.id } },
];

let ownerA: SupabaseClient;

beforeAll(async () => {
  ownerA = await signedIn(studioA.owner);
});

describe("F-2: SECURITY DEFINER helpers are not callable through the Data API", () => {
  for (const helper of helpers) {
    knownIssue("KI-2", `a signed-in user cannot call ${helper.name}`, async () => {
      const { data, error } = await ownerA.rpc(helper.name, helper.args);
      expect(error, `${helper.name} answered ${JSON.stringify(data)}`).not.toBeNull();
    });
  }
});
