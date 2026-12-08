// Clients for the isolation tests. Attacks go through the publishable key and a seeded
// user's session, as the app's browser client does. The observer holds the secret key and
// bypasses RLS: it only arranges fixtures and reads what is really in the database
// afterwards, so a write that RLS should have stopped cannot hide behind RLS filtering the
// attacker's own view (AGENTS.md, invariant 4).
import { createClient, type PostgrestError, type SupabaseClient } from "@supabase/supabase-js";
import { expect } from "vitest";
import type { SeedUser } from "../../scripts/seed/data";
import { readSeedEnv } from "../../scripts/seed/env";
import { DUMMY_TURNSTILE_TOKEN } from "../../scripts/seed/turnstile";

// Refuses a URL that is not the local stack, so attacks never reach a hosted project.
const env = readSeedEnv(process.env);

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

export const anonClient = (): SupabaseClient =>
  createClient(env.url, env.publishableKey, noSession);

export async function signedIn(user: SeedUser): Promise<SupabaseClient> {
  const db = anonClient();
  const { data, error } = await db.auth.signInWithPassword({
    email: user.email,
    password: env.password,
    options: { captchaToken: DUMMY_TURNSTILE_TOKEN },
  });
  if (error || data.user?.id !== user.id) {
    throw new Error(`${user.email} could not sign in: ${error?.message ?? "wrong user id"}`);
  }
  return db;
}

export const observer: SupabaseClient = createClient(env.url, env.secretKey, noSession);

// Rows matching `match` in `table`, as the database holds them.
export async function rowsIn(table: string, match: Record<string, string>): Promise<unknown[]> {
  const { data, error } = await observer.from(table).select("*").match(match);
  if (error) throw new Error(`observer could not read ${table}: ${error.message}`);
  return data;
}

// A read that returns nothing to the caller: no rows, or permission denied. Locally, anon
// holds table grants and RLS returns no rows; on the hosted project anon has no SELECT
// (docs/AUDIT_REPORT.md, "Checks that held"). Any other error fails, so a read broken for
// another reason does not pass as isolated.
export function expectNoRows({ data, error }: { data: unknown; error: PostgrestError | null }) {
  if (error) expect(error.code, error.message).toBe("42501");
  else expect(data).toEqual([]);
}
