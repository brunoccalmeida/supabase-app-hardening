// What the E2E tests need outside the browser: the seed users' password and an observer that
// reads the database with the secret key. The observer only arranges fixtures and reads what is
// really in the database after a journey, so a write the UI reported as saved, or as refused, is
// judged by the table and not by the screen (AGENTS.md, invariant 4). The browser itself only
// ever holds the publishable key and a user's session, as in production.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readSeedEnv } from "../../scripts/seed/env";

// Refuses a URL that is not the local stack.
const env = readSeedEnv(process.env);

export const seedPassword = env.password;

export const observer: SupabaseClient = createClient(env.url, env.secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// E-mail domain of every user and row the E2E tests create; cleanup deletes by it.
export const E2E_DOMAIN = "e2e.example.test";

export async function deleteUsersByEmail(emails: string[]): Promise<void> {
  const { data, error } = await observer.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw new Error(`observer could not list users: ${error.message}`);
  for (const user of data.users.filter((u) => u.email && emails.includes(u.email))) {
    // A studio's owner_id has no cascade from auth.users; delete what the user owns first.
    const studios = await observer.from("studios").delete().eq("owner_id", user.id);
    if (studios.error) throw new Error(`could not delete studios: ${studios.error.message}`);
    const removed = await observer.auth.admin.deleteUser(user.id);
    if (removed.error) throw new Error(`could not delete ${user.email}: ${removed.error.message}`);
  }
}
