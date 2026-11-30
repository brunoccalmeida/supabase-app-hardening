// First step of `bun run smoke`: refuse another project's stack before `supabase db reset`.
import { readSeedEnv } from "./env";
import { assertLocalStackIsThisProject } from "./stack-owner";

assertLocalStackIsThisProject(readSeedEnv(process.env).url);
console.log("The local stack belongs to this project.");
