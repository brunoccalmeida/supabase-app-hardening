// Smoke check for the seed: every seeded user signs in through Auth with the
// publishable key, as the app does, and sees the studio they belong to.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../src/integrations/supabase/types";
import { studios } from "./data";
import { readSeedEnv } from "./env";
import { DUMMY_TURNSTILE_TOKEN } from "./turnstile";

const env = readSeedEnv(process.env);

for (const studio of studios) {
  for (const user of [studio.owner, studio.trainer]) {
    const db = createClient<Database>(env.url, env.publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await db.auth.signInWithPassword({
      email: user.email,
      password: env.password,
      options: { captchaToken: DUMMY_TURNSTILE_TOKEN },
    });
    if (error || data.user?.id !== user.id) {
      throw new Error(`${user.email} could not sign in: ${error?.message ?? "wrong user id"}`);
    }
    const { data: rows, error: readError } = await db.from("studios").select("id");
    if (readError) throw new Error(`${user.email} could not read studios: ${readError.message}`);
    if (!rows.some((r) => r.id === studio.id)) {
      throw new Error(`${user.email} signed in but does not see ${studio.name}`);
    }
    await db.auth.signOut();
    console.log(`ok: ${user.email} signs in and sees ${studio.name}`);
  }
}
