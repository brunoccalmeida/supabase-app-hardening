// F-8: verifyTurnstile must refuse a booking unless Siteverify says the token is valid. The
// isolation suite cannot show a rejected token, since Cloudflare's always-pass test secret
// accepted any token when tried, so Siteverify's answers are stubbed here.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { guardBooking, verifyTurnstile } from "./booking-guard.server";

const request = vi.hoisted(() => ({ header: vi.fn(), ip: vi.fn() }));
vi.mock("@tanstack/react-start/server", () => ({
  getRequestHeader: request.header,
  getRequestIP: request.ip,
}));

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc } }));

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

// createBooking's one call into the guard: the isolation tests show the rate limit through it
// (f8-anonymous-booking-burst.test.ts), these that the Turnstile check is in it too.
describe("guardBooking", () => {
  beforeEach(() => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    request.header.mockReturnValue("192.0.2.7");
    rpc.mockResolvedValue({ data: true, error: null });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    request.header.mockReset();
    request.ip.mockReset();
    rpc.mockReset();
  });

  it("lets a booking through when the token is valid and the IP is within the limit", async () => {
    vi.stubGlobal("fetch", answer(200, { success: true }));

    expect(await guardBooking("token")).toBeNull();
    expect(request.header).toHaveBeenCalledWith("cf-connecting-ip");
    expect(rpc).toHaveBeenCalledWith("claim_booking_attempt", { p_client_ip: "192.0.2.7" });
  });

  it("refuses a rejected token without spending the visitor's limit", async () => {
    vi.stubGlobal("fetch", answer(200, { success: false }));

    expect(await guardBooking("forged")).toMatch(/not a robot/);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("refuses an IP over the limit", async () => {
    vi.stubGlobal("fetch", answer(200, { success: true }));
    rpc.mockResolvedValue({ data: false, error: null });

    expect(await guardBooking("token")).toMatch(/Too many bookings/);
  });

  it("refuses, without blaming the limit, when the limit cannot be checked", async () => {
    vi.stubGlobal("fetch", answer(200, { success: true }));
    rpc.mockResolvedValue({ data: null, error: { message: "schema cache" } });

    expect(await guardBooking("token")).toBe("Booking failed. Please try again.");
  });

  it("counts a request without CF-Connecting-IP by its socket address", async () => {
    vi.stubGlobal("fetch", answer(200, { success: true }));
    request.header.mockReturnValue(undefined);
    request.ip.mockReturnValue("192.0.2.9");

    expect(await guardBooking("token")).toBeNull();
    expect(rpc).toHaveBeenCalledWith("claim_booking_attempt", { p_client_ip: "192.0.2.9" });
  });

  it("refuses a request with no client IP", async () => {
    vi.stubGlobal("fetch", answer(200, { success: true }));
    request.header.mockReturnValue(undefined);
    request.ip.mockReturnValue(undefined);

    expect(await guardBooking("token")).toBe("Booking failed. Please try again.");
    expect(rpc).not.toHaveBeenCalled();
  });
});
