// The security headers of every response the Worker generates (F-10, docs/AUDIT_REPORT.md).
// Static assets never reach the Worker: theirs are in public/_headers.

// sonner adds its stylesheet from JavaScript, with no way to pass a nonce: first an empty <style>,
// then its text, and the browser checks each step. These are the hashes of the empty string and of
// that text. An upgrade of sonner that changes the text fails tests/e2e/f10-security-headers.spec.ts.
const SONNER_STYLE_HASHES =
  "'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=' 'sha256-StEaX+se6YS7pqjzrzMIA0KaX9zF/8zAhvQXZAe5epY='";

export function createCspNonce(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
}

function contentSecurityPolicy(nonce: string): string {
  // The address the browser calls, read as src/integrations/supabase/client.ts reads it. When it is
  // missing or malformed, that client already fails with a message that says so.
  const supabaseUrl = import.meta.env["VITE_SUPABASE_URL"] || process.env["SUPABASE_URL"] || "";
  const supabaseOrigin = URL.canParse(supabaseUrl) ? ` ${new URL(supabaseUrl).origin}` : "";
  return Object.entries({
    "default-src": "'self'",
    // Turnstile: developers.cloudflare.com/turnstile/reference/content-security-policy/
    "script-src": `'self' 'nonce-${nonce}' https://challenges.cloudflare.com`,
    "frame-src": "https://challenges.cloudflare.com",
    "style-src": `'self' 'nonce-${nonce}' ${SONNER_STYLE_HASHES} https://fonts.googleapis.com`,
    "font-src": "https://fonts.gstatic.com",
    "connect-src": `'self'${supabaseOrigin}`,
    "object-src": "'none'",
    "base-uri": "'none'",
    "form-action": "'self'",
    "frame-ancestors": "'none'",
  })
    .map(([directive, sources]) => `${directive} ${sources}`)
    .join("; ");
}

export function withSecurityHeaders(response: Response, nonce: string): Response {
  // A copy, because the headers of some responses (Response.redirect) are immutable
  const secured = new Response(response.body, response);
  secured.headers.set("Content-Security-Policy", contentSecurityPolicy(nonce));
  secured.headers.set("X-Content-Type-Options", "nosniff");
  secured.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return secured;
}
