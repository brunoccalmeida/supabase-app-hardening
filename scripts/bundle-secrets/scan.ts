// Threat model row 3.3 (#139): Supabase keys that must never ship to a browser. Secret keys have
// the form sb_secret_…, and the legacy service_role key is a JWT
// (https://supabase.com/docs/guides/api/api-keys). supabase-js itself ships the bare `sb_secret_`
// prefix to tell key types apart, so a match needs a key body after it; 20 characters is a margin
// under the 31 of a local stack's key, not a documented length.
const SECRET_KEY = /sb_secret_[A-Za-z0-9_-]{20,}/g;
const JWT = /eyJ[A-Za-z0-9_-]+\.(eyJ[A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+/g;

function isServiceRoleJwt(payload: string): boolean {
  let claims: unknown;
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    // A JWT-shaped string whose payload is not JSON is not a token.
    return false;
  }
  return (
    typeof claims === "object" &&
    claims !== null &&
    "role" in claims &&
    claims.role === "service_role"
  );
}

/** One label per key found in `text`; the labels never repeat the key itself. */
export function findSecrets(text: string): string[] {
  const found: string[] = [];
  for (const _ of text.matchAll(SECRET_KEY)) found.push("secret key (sb_secret_…)");
  for (const [, payload] of text.matchAll(JWT)) {
    if (isServiceRoleJwt(payload!)) found.push("service_role JWT");
  }
  return found;
}
