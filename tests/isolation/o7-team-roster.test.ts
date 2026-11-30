import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { studioA } from "../../scripts/seed/data";
import { readSeedEnv } from "../../scripts/seed/env";
import { observer, signedIn } from "./clients";
import { TEST_DOMAIN } from "./public-booking";

// docs/AUDIT_REPORT.md, O-7: the policy "Members see their team" let a trainer read every
// membership row of their studio, with each member's e-mail and role, which no trainer screen
// uses. A trainer reads only their own membership row; the owner still reads the whole team.
//
// The seed has one trainer per studio, so the observer adds a colleague to studio A: a trainer
// must not see a fellow trainer's row either, not only the owner's.
const { password } = readSeedEnv(process.env);
const colleague = { email: `o7.colleague@${TEST_DOMAIN}`, displayName: "O7 Colleague" };

async function removeColleague() {
  const { data, error } = await observer.auth.admin.listUsers({ perPage: 1000 });
  expect(error).toBeNull();
  for (const user of data.users.filter((u) => u.email === colleague.email)) {
    // studio_members.user_id cascades from auth.users, so the membership goes with the user.
    const removed = await observer.auth.admin.deleteUser(user.id);
    expect(removed.error).toBeNull();
  }
}

let trainerA: SupabaseClient;
let ownerA: SupabaseClient;
let colleagueId: string;

beforeAll(async () => {
  await removeColleague();
  const created = await observer.auth.admin.createUser({
    email: colleague.email,
    password,
    email_confirm: true,
  });
  expect(created.error).toBeNull();
  colleagueId = created.data.user!.id;
  const member = await observer.from("studio_members").insert({
    studio_id: studioA.id,
    user_id: colleagueId,
    role: "trainer",
    email: colleague.email,
    display_name: colleague.displayName,
  });
  expect(member.error).toBeNull();

  trainerA = await signedIn(studioA.trainer);
  ownerA = await signedIn(studioA.owner);
});

afterAll(removeColleague);

describe("O-7: the team roster", () => {
  test("trainer A reads only their own membership row, not the owner's or a colleague's", async () => {
    const { data, error } = await trainerA.from("studio_members").select("user_id, email, role");
    expect(error).toBeNull();
    expect(data).toEqual([
      { user_id: studioA.trainer.id, email: studioA.trainer.email, role: "trainer" },
    ]);
  });

  test("owner A still reads the whole team of studio A", async () => {
    const { data, error } = await ownerA
      .from("studio_members")
      .select("user_id, email, role")
      .order("email");
    expect(error).toBeNull();
    expect(data).toEqual([
      { user_id: colleagueId, email: colleague.email, role: "trainer" },
      { user_id: studioA.owner.id, email: studioA.owner.email, role: "owner" },
      { user_id: studioA.trainer.id, email: studioA.trainer.email, role: "trainer" },
    ]);
  });
});
