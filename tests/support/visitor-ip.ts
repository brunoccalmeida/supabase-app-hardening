// A public-booking visitor's address, for the isolation and E2E suites.
import { randomBytes } from "node:crypto";

// Sent as CF-Connecting-IP, the header Cloudflare's edge sets to the client IP
// (https://developers.cloudflare.com/fundamentals/reference/http-headers/). Random in the IPv6
// documentation prefix (RFC 3849), so each run and each test is a new visitor to the rate
// limit (F-8), whose counts outlive the run.
export function newVisitorIp(): string {
  const groups = randomBytes(8).toString("hex").match(/.{4}/g) ?? [];
  return `2001:db8:${groups.join(":")}::1`;
}
