// Vitest globalSetup: starts the app's dev server once for the isolation project, so the
// server-function tests can call it over HTTP (docs/AUDIT_REPORT.md, "Calling a server
// function directly"), and hands the URL to the tests with `provide`
// (https://vitest.dev/config/globalsetup.md).
import type { TestProject } from "vitest/node";
import { loadLocalEnv, startDevServer } from "../support/dev-server";

const TURNSTILE_ALWAYS_PASS_SECRET = "1x0000000000000000000000000000000AA";

declare module "vitest" {
  export interface ProvidedContext {
    appUrl: string;
  }
}

export default async function setup(project: TestProject) {
  loadLocalEnv();
  // createBooking validates a Turnstile token (F-8). The suite sends the dummy token, so it runs
  // with Cloudflare's always-pass test secret key, and requiring that one keeps a real secret
  // out of the tests (https://developers.cloudflare.com/turnstile/troubleshooting/testing/).
  if (process.env["TURNSTILE_SECRET_KEY"] !== TURNSTILE_ALWAYS_PASS_SECRET) {
    throw new Error(
      `TURNSTILE_SECRET_KEY must be Cloudflare's always-pass test secret ${TURNSTILE_ALWAYS_PASS_SECRET} (README, "Run locally").`,
    );
  }
  // The invite tests need the app's own origin, which builds the invite link (O-4), and the local
  // stack's Mailpit, where they read the e-mail Auth sent.
  const missing = ["APP_URL", "MAILPIT_URL"].filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(
      `Missing environment variable(s): ${missing.join(", ")}. See "Run locally" in README.md.`,
    );
  }
  const server = await startDevServer();
  project.provide("appUrl", server.url);
  return server.close;
}
