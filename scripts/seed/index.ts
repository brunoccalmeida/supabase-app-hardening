// Seeds the local stack with two studios. Run after `supabase db reset`; see README.md.
// Data goes through the app's own paths: the owner writes as a signed-in user under RLS,
// and only what the app itself does with the secret key (creating users, adding a
// trainer to a studio) uses the admin client.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/integrations/supabase/types";
import { defaultHours } from "../../src/lib/studio-hours";
import { studios, type SeedStudio, type SeedUser } from "./data";
import { readSeedEnv, type SeedEnv } from "./env";
import { assertLocalStackIsThisProject } from "./stack-owner";
import { DUMMY_TURNSTILE_TOKEN } from "./turnstile";

type Db = SupabaseClient<Database>;

const noSession = { persistSession: false, autoRefreshToken: false };

function check(step: string, error: { message: string } | null): void {
  if (error) throw new Error(`Seed failed at "${step}": ${error.message}`);
}

async function createUser(admin: Db, user: SeedUser, password: string): Promise<void> {
  // The app invites trainers with inviteUserByEmail, which leaves them without a password
  // until they follow the email link. The seed sets the password so every user can sign in.
  const { error } = await admin.auth.admin.createUser({
    id: user.id,
    email: user.email,
    password,
    email_confirm: true,
    user_metadata: { display_name: user.displayName },
  });
  if (error && /already|registered|exists/i.test(error.message)) {
    throw new Error(
      `User ${user.email} already exists. Run "supabase db reset" before seeding again.`,
    );
  }
  check(`create user ${user.email}`, error);
}

async function signIn(env: SeedEnv, user: SeedUser): Promise<Db> {
  const db = createClient<Database>(env.url, env.publishableKey, { auth: noSession });
  const { error } = await db.auth.signInWithPassword({
    email: user.email,
    password: env.password,
    options: { captchaToken: DUMMY_TURNSTILE_TOKEN },
  });
  check(`sign in ${user.email}`, error);
  return db;
}

async function seedStudio(env: SeedEnv, admin: Db, studio: SeedStudio): Promise<void> {
  await createUser(admin, studio.owner, env.password);
  await createUser(admin, studio.trainer, env.password);

  // Same insert as routes/_authenticated/setup.tsx; the t_studio_owner_member trigger
  // adds the owner to studio_members.
  const owner = await signIn(env, studio.owner);
  check(
    `create studio ${studio.slug}`,
    (
      await owner.from("studios").insert({
        id: studio.id,
        slug: studio.slug,
        owner_id: studio.owner.id,
        name: studio.name,
        address: studio.address,
        opening_hours: defaultHours(),
        timezone: studio.timezone,
      })
    ).error,
  );

  // Same row public.accept_studio_invitation inserts when a trainer accepts an invitation
  // (acceptInvitation in lib/team.functions.ts); the seed skips the invite and the accept.
  check(
    `add trainer to ${studio.slug}`,
    (
      await admin.from("studio_members").insert({
        studio_id: studio.id,
        user_id: studio.trainer.id,
        role: "trainer",
        email: studio.trainer.email,
        display_name: studio.trainer.displayName,
      })
    ).error,
  );

  check(
    `create services in ${studio.slug}`,
    (
      await owner.from("services").insert(
        studio.services.map((s) => ({
          id: s.id,
          studio_id: studio.id,
          name: s.name,
          duration_minutes: s.durationMinutes,
        })),
      )
    ).error,
  );

  check(
    `create clients in ${studio.slug}`,
    (
      await owner.from("clients").insert(
        studio.clients.map((c) => ({
          id: c.id,
          studio_id: studio.id,
          name: c.name,
          email: c.email,
          phone: c.phone,
        })),
      )
    ).error,
  );

  const durations = new Map(studio.services.map((s) => [s.id, s.durationMinutes]));
  check(
    `create appointments in ${studio.slug}`,
    (
      await owner.from("appointments").insert(
        studio.appointments.map((a) => ({
          id: a.id,
          studio_id: studio.id,
          client_id: a.clientId,
          service_id: a.serviceId,
          trainer_id: a.trainer === "owner" ? studio.owner.id : studio.trainer.id,
          starts_at: a.startsAt,
          duration_minutes: durations.get(a.serviceId) ?? 60,
          status: a.status,
        })),
      )
    ).error,
  );

  await owner.auth.signOut();
}

const env = readSeedEnv(process.env);
assertLocalStackIsThisProject(env.url);
const admin = createClient<Database>(env.url, env.secretKey, { auth: noSession });
for (const studio of studios) {
  await seedStudio(env, admin, studio);
  console.log(`Seeded ${studio.name}: ${studio.owner.email}, ${studio.trainer.email}`);
}
