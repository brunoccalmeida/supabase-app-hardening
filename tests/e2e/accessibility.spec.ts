// axe scan of the pages a client and a studio owner use, limited to the WCAG A and AA rules, the
// tags the Playwright guide uses to match Accessibility Insights' automated checks
// (https://playwright.dev/docs/accessibility-testing).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { studioA } from "../../scripts/seed/data";
import { seedPassword } from "./db";
import {
  calendarWeek,
  fixTodayInSeededWeek,
  NO_TURNSTILE_TOKEN,
  SEEDED_WEEK,
  signInWithStubbedTurnstile,
} from "./session";

const WCAG_A_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function violations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_A_AA).analyze();
  return results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }));
}

test("the sign-in and public booking pages", async ({ page }) => {
  await page.goto("/auth");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  // The Turnstile widget loads after the heading; the button is enabled only once it has handed
  // out a token, so the scan sees the finished page.
  await expect(page.getByRole("button", { name: "Sign in" }), NO_TURNSTILE_TOKEN).toBeEnabled();
  expect(await violations(page), "/auth").toEqual([]);

  await page.goto(`/book/${studioA.slug}`);
  await expect(page.getByText(studioA.name).first()).toBeVisible();
  expect(await violations(page), `/book/${studioA.slug}`).toEqual([]);
});

test("the owner's pages", async ({ page }) => {
  await signInWithStubbedTurnstile(page, studioA.owner.email, seedPassword);
  // Each page is scanned once its data has arrived: the seeded calendar week, with "today" fixed
  // inside it so the page does not change with the date, and the seeded rows of the client list
  // and the team.
  await fixTodayInSeededWeek(page);
  for (const [path, ready] of [
    [calendarWeek(SEEDED_WEEK), studioA.clients[0]!.name],
    ["/clients", studioA.clients[0]!.name],
    ["/team", studioA.trainer.displayName],
  ] as const) {
    await page.goto(path);
    await expect(page.getByText(ready).visible().first()).toBeVisible();
    expect(await violations(page), path).toEqual([]);
  }
});
