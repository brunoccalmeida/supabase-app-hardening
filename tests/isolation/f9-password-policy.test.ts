// F-9 (docs/AUDIT_REPORT.md): the password policy accepted six-character passwords. The fix
// asks for at least 15 characters and no composition rules (NIST SP 800-63B-4, 3.1.1.2, for a
// password that is the only factor). The local Auth server applies the policy from
// supabase/config.jsonc, so these tests see a short password refused where the app sends it:
// the owner's sign-up and the invitee's set-password (updateUser).
//
// Judged by Auth's state, read with the secret key: a refused sign-up leaves no user, and a
// refused change leaves the old password working.
import type { AuthError } from "@supabase/supabase-js";
import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { DUMMY_TURNSTILE_TOKEN } from "../../scripts/seed/turnstile";
import { anonClient, observer } from "./clients";
import { TEST_DOMAIN } from "./public-booking";

const fourteen = "fourteen-chars";
const fifteen = "fifteen-chars!!";
const strong = "a long enough password for the fixture";
const signer = `f9.signer@${TEST_DOMAIN}`;
const changer = `f9.changer@${TEST_DOMAIN}`;

async function usersWith(email: string) {
  const { data, error } = await observer.auth.admin.listUsers({ perPage: 1000 });
  expect(error).toBeNull();
  return data.users.filter((u) => u.email === email);
}

async function removeFixtures() {
  for (const email of [signer, changer]) {
    for (const user of await usersWith(email)) {
      const removed = await observer.auth.admin.deleteUser(user.id);
      expect(removed.error).toBeNull();
    }
  }
}

function expectWeakPassword(error: AuthError | null) {
  expect(error?.code, error?.message).toBe("weak_password");
}

async function signsIn(email: string, password: string): Promise<boolean> {
  const { error } = await anonClient().auth.signInWithPassword({
    email,
    password,
    options: { captchaToken: DUMMY_TURNSTILE_TOKEN },
  });
  return error === null;
}

beforeEach(removeFixtures);
afterAll(removeFixtures);

describe("password policy (F-9)", () => {
  test("sign-up refuses a 14-character password and creates no user", async () => {
    expect(fourteen).toHaveLength(14);
    const { error } = await anonClient().auth.signUp({
      email: signer,
      password: fourteen,
      options: { captchaToken: DUMMY_TURNSTILE_TOKEN },
    });
    expectWeakPassword(error);
    expect(await usersWith(signer)).toEqual([]);
  });

  test("sign-up accepts a 15-character password with no symbol, digit or capital rule", async () => {
    const lowercase = "fifteen letters";
    expect(lowercase).toHaveLength(15);
    const { error } = await anonClient().auth.signUp({
      email: signer,
      password: lowercase,
      options: { captchaToken: DUMMY_TURNSTILE_TOKEN },
    });
    expect(error).toBeNull();
    expect(await usersWith(signer)).toHaveLength(1);
  });

  test("a signed-in user cannot change to a 14-character password", async () => {
    const created = await observer.auth.admin.createUser({
      email: changer,
      password: strong,
      email_confirm: true,
    });
    expect(created.error).toBeNull();
    const db = anonClient();
    const signedIn = await db.auth.signInWithPassword({
      email: changer,
      password: strong,
      options: { captchaToken: DUMMY_TURNSTILE_TOKEN },
    });
    expect(signedIn.error).toBeNull();

    const { error } = await db.auth.updateUser({ password: fourteen });
    expectWeakPassword(error);
    expect(await signsIn(changer, fourteen)).toBe(false);
    expect(await signsIn(changer, strong)).toBe(true);
  });

  test("a signed-in user can change to a 15-character password", async () => {
    expect(fifteen).toHaveLength(15);
    const created = await observer.auth.admin.createUser({
      email: changer,
      password: strong,
      email_confirm: true,
    });
    expect(created.error).toBeNull();
    const db = anonClient();
    const signedIn = await db.auth.signInWithPassword({
      email: changer,
      password: strong,
      options: { captchaToken: DUMMY_TURNSTILE_TOKEN },
    });
    expect(signedIn.error).toBeNull();

    const { error } = await db.auth.updateUser({ password: fifteen });
    expect(error).toBeNull();
    expect(await signsIn(changer, fifteen)).toBe(true);
  });
});
