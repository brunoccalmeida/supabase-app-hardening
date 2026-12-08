// F-9 follow-up (#72): with the password policy alone, guessing passwords was slowed only by
// Auth's per-address rate limits. The local Auth server now requires a Cloudflare Turnstile
// token on sign-up and sign-in (auth.captcha in supabase/config.jsonc). Auth reads it from
// gotrue_meta_security.captcha_token and refuses a request without one with captcha_failed
// (supabase/auth v2.198.0, internal/api/middleware.go, verifyCaptcha).
//
// Judged by Auth's state, read with the secret key: a refused sign-up leaves no user, and a
// refused sign-in hands out no session.
import type { AuthError } from "@supabase/supabase-js";
import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { studioA } from "../../scripts/seed/data";
import { readSeedEnv } from "../../scripts/seed/env";
import { DUMMY_TURNSTILE_TOKEN } from "../../scripts/seed/turnstile";
import { anonClient, observer } from "./clients";
import { TEST_DOMAIN } from "./public-booking";

const { password } = readSeedEnv(process.env);
const signer = `f9.captcha.signer@${TEST_DOMAIN}`;
const owner = studioA.owner.email;

async function usersWith(email: string) {
  const { data, error } = await observer.auth.admin.listUsers({ perPage: 1000 });
  expect(error).toBeNull();
  return data.users.filter((u) => u.email === email);
}

async function removeFixtures() {
  for (const user of await usersWith(signer)) {
    const removed = await observer.auth.admin.deleteUser(user.id);
    expect(removed.error).toBeNull();
  }
}

function expectCaptchaRefusal(error: AuthError | null) {
  expect(error?.code, error?.message).toBe("captcha_failed");
}

beforeEach(removeFixtures);
afterAll(removeFixtures);

describe("CAPTCHA on sign-up and sign-in (F-9 follow-up)", () => {
  test("sign-in without a CAPTCHA token is refused and hands out no session", async () => {
    const { data, error } = await anonClient().auth.signInWithPassword({
      email: owner,
      password,
    });
    expectCaptchaRefusal(error);
    expect(data.session).toBeNull();
  });

  test("sign-up without a CAPTCHA token is refused and creates no user", async () => {
    const { error } = await anonClient().auth.signUp({
      email: signer,
      password: "a long enough password for the fixture",
    });
    expectCaptchaRefusal(error);
    expect(await usersWith(signer)).toEqual([]);
  });

  test("sign-in with a token the CAPTCHA provider accepts hands out a session", async () => {
    const { data, error } = await anonClient().auth.signInWithPassword({
      email: owner,
      password,
      options: { captchaToken: DUMMY_TURNSTILE_TOKEN },
    });
    expect(error).toBeNull();
    expect(data.user?.email).toBe(owner);
  });
});
