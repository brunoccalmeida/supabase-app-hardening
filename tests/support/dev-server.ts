// Starts the app's dev server in the calling process, for the suites that drive the app over
// HTTP: the isolation suite's server-function tests (Vitest globalSetup) and the E2E tests
// (Playwright globalSetup). It runs through Vite's JavaScript API, which reads the project's
// vite.config.ts (https://vite.dev/guide/api-javascript.md); no child process to kill, which
// Windows would not do on SIGTERM (https://playwright.dev/docs/test-webserver).
import { createServer, loadEnv } from "vite";
import { readSeedEnv } from "../../scripts/seed/env";
import { assertLocalStackIsThisProject } from "../../scripts/seed/stack-owner";

export type DevServer = { url: string; close: () => Promise<void> };

const MODE = "development";

// The server functions read SUPABASE_* from process.env, which lacked the .env.local values in
// the test runner's main process (observed in M3c). loadEnv merges the .env files with what
// process.env already holds (https://vite.dev/guide/api-javascript.md); in Vite 8.1.7's loadEnv
// the process.env value is copied last, so the shell wins. The server functions write with the
// secret key to SUPABASE_URL: anything that is not this project's local stack is refused.
export function loadLocalEnv(): void {
  Object.assign(process.env, loadEnv(MODE, process.cwd(), ""));
  assertLocalStackIsThisProject(readSeedEnv(process.env).url);
}

export async function startDevServer(): Promise<DevServer> {
  const server = await createServer({ configFile: "vite.config.ts", mode: MODE, logLevel: "warn" });
  await server.listen();
  const local = server.resolvedUrls?.local[0];
  if (!local) {
    await server.close();
    throw new Error("The app's dev server started but reported no local URL.");
  }
  const url = local.replace(/\/$/, "");
  // A fresh dev server answered "Invalid server function ID" for inviteTrainer until the
  // browser had loaded team.functions.ts (observed in M3c, also on `bun run dev`), so load
  // each server-function file as the browser does.
  for (const file of ["booking.functions.ts", "team.functions.ts"]) {
    const res = await fetch(`${url}/src/lib/${file}`);
    if (!res.ok) {
      await server.close();
      throw new Error(`the dev server answered ${res.status} for /src/lib/${file}`);
    }
  }
  return { url, close: () => server.close() };
}
