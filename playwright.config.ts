// E2E tests of the critical journeys (M6, docs/PLANO_INICIAL.md), against the local stack and
// the app's dev server, which tests/e2e/global-setup.ts starts.
import { defineConfig, devices } from "@playwright/test";
import { E2E_BASE_URL } from "./tests/e2e/base-url";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  // Every test talks to the same local database and the same seeded users.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env["CI"],
  reporter: process.env["CI"] ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: E2E_BASE_URL,
    // Fixed so a run does not depend on the machine: the seeded studios use UTC, and the
    // server renders dates in English.
    locale: "en-US",
    timezoneId: "UTC",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // Pixel 7 runs on Chromium, so CI installs one browser
    // (packages/isomorphic/deviceDescriptorsSource.json in the Playwright repository).
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
