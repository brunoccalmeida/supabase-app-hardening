import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect } from "vitest";
import { studioA } from "../../scripts/seed/data";
import { signedIn } from "./clients";
import { knownIssue } from "./known-issue";

// docs/AUDIT_REPORT.md, O-7: the policy "Members see their team" lets a trainer read every
// membership row of their studio, with each member's e-mail and role, which no trainer screen
// uses. A trainer should read only their own membership row.
let trainerA: SupabaseClient;

beforeAll(async () => {
  trainerA = await signedIn(studioA.trainer);
});

describe("O-7: a trainer reads only their own membership row", () => {
  knownIssue("KI-7", "trainer A reads no other member of studio A", async () => {
    const { data, error } = await trainerA.from("studio_members").select("user_id, email, role");
    expect(error).toBeNull();
    expect(data).toEqual([
      { user_id: studioA.trainer.id, email: studioA.trainer.email, role: "trainer" },
    ]);
  });
});
