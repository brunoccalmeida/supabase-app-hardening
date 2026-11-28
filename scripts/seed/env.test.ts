import { describe, expect, it } from "vitest";
import { readSeedEnv } from "./env";

const valid = {
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_local",
  SUPABASE_SERVICE_ROLE_KEY: "sb_secret_local",
  SEED_USER_PASSWORD: "local-only-password",
};

describe("readSeedEnv", () => {
  it("returns the configuration when every variable is set", () => {
    expect(readSeedEnv(valid)).toEqual({
      url: "http://127.0.0.1:54321",
      publishableKey: "sb_publishable_local",
      secretKey: "sb_secret_local",
      password: "local-only-password",
    });
  });

  it("names every missing or empty variable", () => {
    expect(() =>
      readSeedEnv({ SUPABASE_URL: valid.SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY: "" }),
    ).toThrow(
      "Missing environment variable(s): SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY, SEED_USER_PASSWORD",
    );
  });

  it.each(["localhost", "127.0.0.1", "[::1]"])("accepts the local host %s", (host) => {
    expect(readSeedEnv({ ...valid, SUPABASE_URL: `http://${host}:54321` }).url).toBe(
      `http://${host}:54321`,
    );
  });

  it("refuses a URL that is not the local stack", () => {
    expect(() => readSeedEnv({ ...valid, SUPABASE_URL: "https://abcdefghij.supabase.co" })).toThrow(
      "SUPABASE_URL must point to the local stack",
    );
  });

  it("refuses a URL that does not parse", () => {
    expect(() => readSeedEnv({ ...valid, SUPABASE_URL: "not a url" })).toThrow(
      "SUPABASE_URL is not a valid URL",
    );
  });
});
