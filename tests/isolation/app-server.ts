// Vitest globalSetup: starts the app's dev server once for the isolation project, so the
// server-function tests can call it over HTTP (docs/AUDIT_REPORT.md, "Calling a server
// function directly"). It runs in-process through Vite's JavaScript API, which reads the
// project's vite.config.ts (https://vite.dev/guide/api-javascript.md), and hands the URL to
// the tests with `provide` (https://vitest.dev/config/globalsetup.md).
import { createServer, loadEnv } from "vite";
import type { TestProject } from "vitest/node";
import { readSeedEnv } from "../../scripts/seed/env";

declare module "vitest" {
  export interface ProvidedContext {
    appUrl: string;
  }
}

export default async function setup(project: TestProject) {
  // The server functions read SUPABASE_* from process.env, which lacked the .env.local values
  // in Vitest's main process (observed in M3c). loadEnv merges the .env files with what
  // process.env already holds (https://vite.dev/guide/api-javascript.md); in Vite 8.1.7's
  // loadEnv the process.env value is copied last, so the shell wins.
  const mode = "development";
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  // The server functions write with the secret key to SUPABASE_URL: refuse anything that is
  // not the local stack before the server starts.
  readSeedEnv(process.env);
  const server = await createServer({ configFile: "vite.config.ts", mode, logLevel: "warn" });
  await server.listen();
  const url = server.resolvedUrls?.local[0];
  if (!url) {
    await server.close();
    throw new Error("The app's dev server started but reported no local URL.");
  }
  const appUrl = url.replace(/\/$/, "");
  // A fresh dev server answered "Invalid server function ID" for inviteTrainer until the
  // browser had loaded team.functions.ts (observed in M3c, also on `bun run dev`), so load
  // each file under test as the browser does.
  for (const file of ["booking.functions.ts", "team.functions.ts"]) {
    const res = await fetch(`${appUrl}/src/lib/${file}`);
    if (!res.ok) {
      await server.close();
      throw new Error(`the dev server answered ${res.status} for /src/lib/${file}`);
    }
  }
  project.provide("appUrl", appUrl);
  return () => server.close();
}
