// Threat model row 1.1 (docs/THREAT_MODEL.md): a caller forges or alters a user token to call
// the team functions as someone else. requireSupabaseAuth passes the bearer to auth.getClaims,
// which checks its signature (docs/AUDIT_REPORT.md, "Checks that held"); each forged token here
// is built from a real session, so only that signature check tells it apart.
//
// acceptInvitation is the target because the middleware is all that stands behind it: the
// handler acts with the secret key on the user ID the middleware hands over, so no RLS and no
// second check of the token follow. A forged `sub` accepted there would bind the victim to a
// studio they did not choose. (inviteTrainer has a second layer: it reads the caller's studio
// through the Data API with the same token, which PostgREST verifies again.)
//
// Like F-5, the victim is not a seed user: a seed user always has a membership, and the UNIQUE
// on studio_members.user_id would stop the accept before the token mattered.
import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { studioA, studioB } from "../../scripts/seed/data";
import { readSeedEnv } from "../../scripts/seed/env";
import { DUMMY_TURNSTILE_TOKEN } from "../../scripts/seed/turnstile";
import { anonClient, observer, rowsIn, signedIn } from "./clients";
import { TEST_DOMAIN } from "./public-booking";
import { callServerFn, resultOf, type ServerFnReply } from "./server-fn";

const { password } = readSeedEnv(process.env);
const victim = `forged.victim@${TEST_DOMAIN}`;
const invitationId = "0f0f0f0f-0000-4000-8000-000000000011";

let victimId: string;

async function removeFixtures() {
  // studio_members.user_id cascades from auth.users, so a membership goes with the user.
  const { data, error } = await observer.auth.admin.listUsers({ perPage: 1000 });
  expect(error).toBeNull();
  for (const user of data.users.filter((u) => u.email === victim)) {
    const removed = await observer.auth.admin.deleteUser(user.id);
    expect(removed.error).toBeNull();
  }
  const invitations = await observer.from("studio_invitations").delete().eq("email", victim);
  expect(invitations.error).toBeNull();
}

beforeEach(async () => {
  await removeFixtures();
  const created = await observer.auth.admin.createUser({
    email: victim,
    password,
    email_confirm: true,
  });
  expect(created.error).toBeNull();
  victimId = created.data.user!.id;
  const invitation = await observer.from("studio_invitations").insert({
    id: invitationId,
    studio_id: studioA.id,
    email: victim,
    display_name: "Victim",
  });
  expect(invitation.error).toBeNull();
});

afterAll(removeFixtures);

async function victimToken(): Promise<string> {
  const { data, error } = await anonClient().auth.signInWithPassword({
    email: victim,
    password,
    options: { captchaToken: DUMMY_TURNSTILE_TOKEN },
  });
  if (error || !data.session) throw new Error(`${victim} could not sign in: ${error?.message}`);
  return data.session.access_token;
}

async function trainerBToken(): Promise<string> {
  const { data } = await (await signedIn(studioB.trainer)).auth.getSession();
  if (!data.session) throw new Error(`${studioB.trainer.email} has no session after signing in`);
  return data.session.access_token;
}

const encode = (part: object) => Buffer.from(JSON.stringify(part)).toString("base64url");
const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));

// The token with its payload changed and its original header and signature kept.
function withClaims(token: string, change: (claims: Record<string, unknown>) => object): string {
  const [header, payload, signature] = token.split(".");
  return [header, encode(change(decode(payload!))), signature].join(".");
}

const accept = (token: string): Promise<ServerFnReply> =>
  callServerFn(
    "team.functions.ts",
    "acceptInvitation",
    "POST",
    { invitationId },
    { Authorization: `Bearer ${token}` },
  );

async function expectRefused(reply: ServerFnReply) {
  expect(await rowsIn("studio_members", { user_id: victimId })).toEqual([]);
  expect(await rowsIn("studio_invitations", { id: invitationId })).toHaveLength(1);
  // The framework answers a thrown error with 200 and the error serialized in the body.
  expect(reply.text).toContain("Unauthorized: Invalid token");
}

describe("row 1.1: requireSupabaseAuth refuses a forged or altered token", () => {
  test("control: the victim's own token accepts, and the membership is recorded", async () => {
    expect(resultOf(await accept(await victimToken()))).toEqual({ ok: true });
    expect(await rowsIn("studio_members", { user_id: victimId })).toMatchObject([
      { studio_id: studioA.id, role: "trainer" },
    ]);
  });

  test("trainer B's token with `sub` changed to the victim is refused", async () => {
    const token = withClaims(await trainerBToken(), (claims) => ({ ...claims, sub: victimId }));
    await expectRefused(await accept(token));
  });

  test("the victim's token with `exp` moved a day later is refused", async () => {
    const token = withClaims(await victimToken(), (claims) => ({
      ...claims,
      exp: (claims["exp"] as number) + 24 * 60 * 60,
    }));
    await expectRefused(await accept(token));
  });

  test("trainer B's claims with the victim's `sub` under `alg: none`, unsigned, are refused", async () => {
    const [, payload] = (await trainerBToken()).split(".");
    const claims = { ...decode(payload!), sub: victimId };
    const token = [encode({ alg: "none", typ: "JWT" }), encode(claims), ""].join(".");
    await expectRefused(await accept(token));
  });
});
