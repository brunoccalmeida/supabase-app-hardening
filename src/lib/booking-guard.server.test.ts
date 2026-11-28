// F-8: verifyTurnstile must refuse a booking unless Siteverify says the token is valid. The
// isolation suite cannot show a rejected token, since Cloudflare's always-pass test secret
// accepted any token when tried, so Siteverify's answers are stubbed here.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verifyTurnstile } from "./booking-guard.server";

const answer = (status: number, body: unknown) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe("verifyTurnstile", () => {
  beforeEach(() => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("accepts a token Siteverify validates, sending the secret, token and IP", async () => {
    const fetch = answer(200, { success: true, "error-codes": [] });
    vi.stubGlobal("fetch", fetch);

    expect(await verifyTurnstile("token", "192.0.2.1")).toBe(true);
    const body = fetch.mock.calls[0]?.[1]?.body as URLSearchParams;
    expect(Object.fromEntries(body)).toEqual({
      secret: "test-secret",
      response: "token",
      remoteip: "192.0.2.1",
    });
  });

  it("refuses a token Siteverify rejects", async () => {
    vi.stubGlobal(
      "fetch",
      answer(200, { success: false, "error-codes": ["invalid-input-response"] }),
    );

    expect(await verifyTurnstile("forged", "192.0.2.1")).toBe(false);
  });

  it("refuses when Siteverify answers with an error status", async () => {
    vi.stubGlobal("fetch", answer(500, { success: true }));

    expect(await verifyTurnstile("token", "192.0.2.1")).toBe(false);
  });

  it("refuses when Siteverify cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));

    expect(await verifyTurnstile("token", "192.0.2.1")).toBe(false);
  });

  it("fails loudly when the secret key is not configured", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    vi.stubGlobal("fetch", answer(200, { success: true }));

    await expect(verifyTurnstile("token", "192.0.2.1")).rejects.toThrow(/TURNSTILE_SECRET_KEY/);
  });
});
