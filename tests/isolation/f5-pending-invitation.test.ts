// F-5 (docs/AUDIT_REPORT.md): an invite used to bind the invited address to the inviter's
// studio at once, and the UNIQUE on studio_members.user_id then locked the address there. The
// fix records a pending invitation, and membership starts only when the person who owns the
// address accepts it after signing in.
//
// Depends on our local Auth settings (supabase/config.jsonc): the local stack delivers the
// invite to Mailpit for any address. The hosted project's built-in e-mail service refuses
// addresses outside the project's team, so there the invite fails until custom SMTP is set
// (report, F-5 "On the hosted project", and O-5).
//
// Unlike the rest of the suite, two actors here are not seed users: the invitee, whose account
// the invite creates, and a user with no studio. A seed user always has a membership, and the
// UNIQUE on studio_members.user_id would stop their accept before the e-mail check is reached.
import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { studioA, studioB, type SeedUser } from "../../scripts/seed/data";
import { readSeedEnv } from "../../scripts/seed/env";
import { DUMMY_TURNSTILE_TOKEN } from "../../scripts/seed/turnstile";
import { anonClient, expectNoRows, observer, rowsIn, signedIn } from "./clients";
import { TEST_DOMAIN } from "./public-booking";
import { callServerFn, resultOf } from "./server-fn";

const { password } = readSeedEnv(process.env);
const victim = `f5.victim@${TEST_DOMAIN}`;
const other = `f5.other@${TEST_DOMAIN}`;

type Reply = { ok: true } | { ok: false; error: string };
type Invitation = { id: string; studioName: string };

async function usersWith(email: string) {
  const { data, error } = await observer.auth.admin.listUsers({ perPage: 1000 });
  expect(error).toBeNull();
  return data.users.filter((u) => u.email === email);
}

async function removeFixtures() {
  for (const email of [victim, other]) {
    for (const user of await usersWith(email)) {
      const studios = await observer.from("studios").delete().eq("owner_id", user.id);
      expect(studios.error).toBeNull();
      const removed = await observer.auth.admin.deleteUser(user.id);
      expect(removed.error).toBeNull();
    }
    const invitations = await observer.from("studio_invitations").delete().eq("email", email);
    expect(invitations.error).toBeNull();
  }
  const seeded = await observer
    .from("studio_invitations")
    .delete()
    .eq("email", studioB.owner.email);
  expect(seeded.error).toBeNull();
}

async function tokenOf(user: SeedUser): Promise<string> {
  const { data } = await (await signedIn(user)).auth.getSession();
  if (!data.session) throw new Error(`${user.email} has no session after signing in`);
  return data.session.access_token;
}

async function sessionFor(email: string) {
  const db = anonClient();
  const { data, error } = await db.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken: DUMMY_TURNSTILE_TOKEN },
  });
  if (error || !data.session) throw new Error(`${email} could not sign in: ${error?.message}`);
  return { db, token: data.session.access_token, userId: data.session.user.id };
}

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

async function invite(ownerToken: string, email = victim): Promise<Reply> {
  return resultOf<Reply>(
    await callServerFn(
      "team.functions.ts",
      "inviteTrainer",
      "POST",
      { email, name: "Victim" },
      bearer(ownerToken),
    ),
  );
}

// The invited person follows the e-mail link, which confirms the address, and sets a password on
// /set-password; the observer does both directly, so the test can sign in as them.
async function victimSession() {
  const [user] = await usersWith(victim);
  if (!user) throw new Error("the invite created no account for the victim");
  const set = await observer.auth.admin.updateUserById(user.id, { password, email_confirm: true });
  expect(set.error).toBeNull();
  return sessionFor(victim);
}

async function invitationsOf(token: string): Promise<Invitation[]> {
  return resultOf<Invitation[]>(
    await callServerFn("team.functions.ts", "listMyInvitations", "GET", {}, bearer(token)),
  );
}

const respond = async (fn: "acceptInvitation" | "declineInvitation", id: string, token: string) =>
  callServerFn("team.functions.ts", fn, "POST", { invitationId: id }, bearer(token));

async function invitationTo(studioId: string): Promise<{ id: string }> {
  const rows = (await rowsIn("studio_invitations", { email: victim, studio_id: studioId })) as {
    id: string;
  }[];
  expect(rows).toHaveLength(1);
  return rows[0]!;
}

let ownerA: string;
let ownerB: string;

beforeEach(async () => {
  await removeFixtures();
  ownerA ??= await tokenOf(studioA.owner);
  ownerB ??= await tokenOf(studioB.owner);
  expect(await invite(ownerA)).toEqual({ ok: true });
});

afterAll(removeFixtures);

describe("an invite", () => {
  test("records a pending invitation and binds no membership before the invitee accepts", async () => {
    expect(await rowsIn("studio_members", { email: victim })).toEqual([]);
    await invitationTo(studioA.id);
  });

  test("leaves the invitee free to create their own studio", async () => {
    const { db, userId } = await victimSession();
    const created = await db
      .from("studios")
      .insert({ owner_id: userId, name: "Victim Studio", address: "", timezone: "UTC" });
    expect(created.error).toBeNull();

    expect(await rowsIn("studio_members", { email: victim })).toMatchObject([
      { role: "owner", user_id: userId },
    ]);
  });

  test("of an address another studio already invited is recorded for that studio too", async () => {
    expect(await invite(ownerB)).toEqual({ ok: true });
    await invitationTo(studioB.id);
  });

  test("answers the same for an address that already has an account, and records the invitation", async () => {
    expect(await invite(ownerA, studioB.owner.email)).toEqual({ ok: true });
    expect(
      await rowsIn("studio_invitations", { email: studioB.owner.email, studio_id: studioA.id }),
    ).toHaveLength(1);
  });

  // Auth stamps invited_at each time it sends the invite e-mail (invite.go and mail.go, Auth
  // v2.199.0), so a repeated invite that sends nothing leaves it unchanged.
  test("sent again for the same studio sends the invite e-mail again", async () => {
    const before = (await usersWith(victim))[0]?.invited_at;
    expect(before).toBeTruthy();

    expect(await invite(ownerA)).toEqual({ ok: true });

    const after = (await usersWith(victim))[0]?.invited_at;
    expect(Date.parse(after!)).toBeGreaterThan(Date.parse(before!));
    await invitationTo(studioA.id);
  });
});

describe("the invitee", () => {
  test("sees the invitation and becomes a trainer of that studio by accepting it", async () => {
    const { token } = await victimSession();
    const { id } = await invitationTo(studioA.id);
    expect(await invitationsOf(token)).toEqual([{ id, studioName: studioA.name }]);

    expect(resultOf<Reply>(await respond("acceptInvitation", id, token))).toEqual({ ok: true });

    expect(await rowsIn("studio_members", { email: victim })).toMatchObject([
      { role: "trainer", studio_id: studioA.id, display_name: "Victim" },
    ]);
    expect(await rowsIn("studio_invitations", { email: victim })).toEqual([]);
  });

  test("declining removes the invitation and binds nothing", async () => {
    const { token } = await victimSession();
    const { id } = await invitationTo(studioA.id);

    expect(resultOf<Reply>(await respond("declineInvitation", id, token))).toEqual({ ok: true });

    expect(await rowsIn("studio_invitations", { email: victim })).toEqual([]);
    expect(await rowsIn("studio_members", { email: victim })).toEqual([]);
  });
});

describe("someone who is not the invitee", () => {
  test("cannot see, accept or decline the invitation", async () => {
    const created = await observer.auth.admin.createUser({
      email: other,
      password,
      email_confirm: true,
    });
    expect(created.error).toBeNull();
    const { token } = await sessionFor(other);
    const { id } = await invitationTo(studioA.id);

    expect(await invitationsOf(token)).toEqual([]);
    await respond("acceptInvitation", id, token);
    await respond("declineInvitation", id, token);

    expect(await rowsIn("studio_members", { user_id: created.data.user!.id })).toEqual([]);
    expect(await rowsIn("studio_invitations", { id })).toHaveLength(1);
  });

  test("owner B cannot see or cancel studio A's invitation", async () => {
    const db = await signedIn(studioB.owner);
    const { id } = await invitationTo(studioA.id);

    await db.from("studio_invitations").delete().eq("id", id);

    expect(await rowsIn("studio_invitations", { id })).toHaveLength(1);
    expectNoRows(await db.from("studio_invitations").select("*").eq("id", id));
  });

  test("trainer A cannot see studio A's invitations", async () => {
    const db = await signedIn(studioA.trainer);
    const { id } = await invitationTo(studioA.id);

    expectNoRows(await db.from("studio_invitations").select("*").eq("id", id));
  });

  test("anon cannot see invitations", async () => {
    expectNoRows(await anonClient().from("studio_invitations").select("*"));
  });
});

describe("the inviting owner", () => {
  test("sees and cancels their studio's invitation", async () => {
    const db = await signedIn(studioA.owner);
    const { id } = await invitationTo(studioA.id);

    const seen = await db.from("studio_invitations").select("id, email").eq("id", id);
    expect(seen.data).toEqual([{ id, email: victim }]);
    const cancelled = await db.from("studio_invitations").delete().eq("id", id);
    expect(cancelled.error).toBeNull();

    expect(await rowsIn("studio_invitations", { id })).toEqual([]);
  });
});
