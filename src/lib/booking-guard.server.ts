// F-8 (docs/AUDIT_REPORT.md): the two layers that stand between an anonymous visitor and
// createBooking, which writes with the secret key. A Cloudflare Turnstile token, validated on
// the server, makes each booking cost a solved challenge; a per-visitor rate limit (IPv4
// address or IPv6 /64), counted in Postgres, caps what one visitor books even when the
// challenges are solved.
import { getRequestHeader, getRequestIP } from "@tanstack/react-start/server";

const SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const SITEVERIFY_TIMEOUT_MS = 5000;

// Cloudflare's edge sets CF-Connecting-IP to the address that connected to it
// (https://developers.cloudflare.com/fundamentals/reference/http-headers/). X-Forwarded-For is
// not used: Cloudflare appends to a value the client sent, so its first entry can be forged.
// Off Cloudflare (the dev server), the socket address.
function clientIp(): string | undefined {
  return getRequestHeader("cf-connecting-ip") ?? getRequestIP();
}

// The widget alone does not protect the endpoint: a script can post any string, so the token
// is validated with Siteverify, which also rejects a token already used
// (https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).
// Fails closed: an unreachable or failing Siteverify refuses the booking, and says why in the log.
export async function verifyTurnstile(token: string, remoteIp: string): Promise<boolean> {
  const secret = process.env["TURNSTILE_SECRET_KEY"];
  if (!secret) {
    throw new Error("Missing environment variable TURNSTILE_SECRET_KEY: online booking is off.");
  }
  let res: Response;
  try {
    res = await fetch(SITEVERIFY, {
      method: "POST",
      body: new URLSearchParams({ secret, response: token, remoteip: remoteIp }),
      signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MS),
    });
  } catch (error) {
    console.error("Turnstile Siteverify unreachable", error);
    return false;
  }
  if (!res.ok) {
    console.error(`Turnstile Siteverify answered ${res.status}`);
    return false;
  }
  const outcome = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
  if (outcome.success !== true) {
    console.warn("Turnstile token rejected", outcome["error-codes"]);
    return false;
  }
  return true;
}

// Records the attempt and answers whether this IP is still within the limit
// (public.claim_booking_attempt, migration booking_rate_limit).
async function claimBookingAttempt(ip: string): Promise<"granted" | "limited" | "failed"> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("claim_booking_attempt", { p_client_ip: ip });
  if (error) {
    console.error("claim_booking_attempt failed", error);
    return "failed";
  }
  return data === true ? "granted" : "limited";
}

// Both layers, in order, for createBooking: null lets the booking through, a string is the
// refusal shown to the visitor. The Turnstile check runs first, so a request without a solved
// challenge does not spend the visitor's limit.
export async function guardBooking(turnstileToken: string): Promise<string | null> {
  const ip = clientIp();
  if (!ip) {
    console.error("createBooking: the request carries no client IP");
    return "Booking failed. Please try again.";
  }
  if (!(await verifyTurnstile(turnstileToken, ip))) {
    return "We could not confirm you are not a robot. Please try again.";
  }
  const claim = await claimBookingAttempt(ip);
  if (claim === "limited") {
    return "Too many bookings from your connection. Please try again in an hour.";
  }
  if (claim === "failed") return "Booking failed. Please try again.";
  return null;
}
