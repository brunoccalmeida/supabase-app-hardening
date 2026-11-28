// F-5 (docs/AUDIT_REPORT.md): inviteTrainer checks only that the caller owns a studio, then
// creates an account for whatever address it gets and binds it to the caller's studio at
// once, before the person accepts anything; the UNIQUE on studio_members.user_id then locks
// the address into that studio.
//
// Depends on our local Auth settings (supabase/config.jsonc): the local stack delivers the
// invite to Mailpit for any address. The hosted project's built-in e-mail service refuses
// addresses outside the project's team, so there the invite fails until custom SMTP is set
// (report, F-5 "On the hosted project", and O-5).
import { afterAll, beforeAll, expect } from "vitest";
import { studioA } from "../../scripts/seed/data";
import { observer, rowsIn, signedIn } from "./clients";
import { TEST_DOMAIN } from "./public-booking";
import { knownIssue } from "./known-issue";
import { callServerFn } from "./server-fn";

const victim = `f5.victim@${TEST_DOMAIN}`;
let ownerToken: string;

async function removeVictim() {
  const member = await observer.from("studio_members").delete().eq("email", victim);
  expect(member.error).toBeNull();
  const { data, error } = await observer.auth.admin.listUsers({ perPage: 1000 });
  expect(error).toBeNull();
  for (const user of data.users.filter((u) => u.email === victim)) {
    const removed = await observer.auth.admin.deleteUser(user.id);
    expect(removed.error).toBeNull();
  }
}

beforeAll(async () => {
  await removeVictim();
  const owner = await signedIn(studioA.owner);
  const { data } = await owner.auth.getSession();
  if (!data.session) throw new Error("owner A has no session after signing in");
  ownerToken = data.session.access_token;
});

afterAll(removeVictim);

knownIssue(
  "KI-3",
  "an invite does not bind an address to the inviter's studio before its owner accepts",
  async () => {
    await callServerFn(
      "team.functions.ts",
      "inviteTrainer",
      "POST",
      { email: victim, name: "Victim", redirectTo: "https://attacker.example/x" },
      { Authorization: `Bearer ${ownerToken}` },
    );

    expect(await rowsIn("studio_members", { email: victim })).toEqual([]);
  },
);
