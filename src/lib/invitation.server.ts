import type { User } from "@supabase/supabase-js";

// The e-mail an invitation may be matched against: the user's address once Auth has confirmed
// they own it, and never the access token's e-mail claim, which Supabase does not document as
// verified (F-5, supabase/migrations/20261128233046_studio_invitations.sql).
export function confirmedEmail(user: Pick<User, "email" | "email_confirmed_at">): string | null {
  return user.email && user.email_confirmed_at ? user.email.toLowerCase() : null;
}

export async function confirmedEmailOf(userId: string): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (error) throw new Error(`could not read user ${userId}: ${error.message}`);
  return confirmedEmail(data.user);
}

// O-4 (docs/AUDIT_REPORT.md): the invite link is built from the app's own origin, set by the
// deployment in APP_URL, and never from the caller. Auth still checks it against the project's
// Redirect URLs, which must hold `${APP_URL}/set-password`.
export function inviteRedirectUrl(env: Record<string, string | undefined> = process.env): string {
  const value = env["APP_URL"];
  if (!value) throw new Error("Missing environment variable APP_URL: invites are off.");
  const url = URL.parse(value);
  if (!url || (url.protocol !== "https:" && url.protocol !== "http:")) {
    throw new Error(`APP_URL must be an http or https URL, got "${value}".`);
  }
  return `${url.origin}/set-password`;
}
