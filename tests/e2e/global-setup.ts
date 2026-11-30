// Playwright globalSetup: loads the local stack's values from .env.local and starts the app's
// dev server in the runner's process. Tests and workers read what is set here on process.env,
// and the returned function is the global teardown
// (https://playwright.dev/docs/test-global-setup-teardown).
import { loadLocalEnv, startDevServer } from "../support/dev-server";
import { E2E_BASE_URL } from "./base-url";

export default async function globalSetup() {
  loadLocalEnv();
  // The invite journey reads the e-mail Auth sent from the local stack's Mailpit.
  if (!process.env["MAILPIT_URL"]) {
    throw new Error(`Missing environment variable MAILPIT_URL. See "Run locally" in README.md.`);
  }
  const server = await startDevServer();
  // playwright.config.ts is read before this runs, so its baseURL is fixed; the generator's
  // vite config uses strictPort, so the server is there or did not start at all.
  if (server.url !== E2E_BASE_URL) {
    await server.close();
    throw new Error(`The dev server started at ${server.url}, not at ${E2E_BASE_URL}.`);
  }
  return server.close;
}
