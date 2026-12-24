// Journey: opening a page by its URL instead of through the app's navigation. The app's routes
// carry no studio ID: every page reads the signed-in user's own studio, and RLS filters what the
// Data API returns (the isolation suites test that layer). What a URL can reach is therefore the
// signed-out user's access to staff pages, a trainer's access to owner pages, and a week of the
// calendar in which the other studio also has appointments. Each absence check follows a
// positive control on the same page, so it does not pass before the data has arrived.
import { expect, test } from "@playwright/test";
import { studioA, studioB } from "../../scripts/seed/data";
import { seedPassword } from "./db";
import {
  calendarWeek,
  fixTodayInSeededWeek,
  SEEDED_WEEK,
  signInWithStubbedTurnstile,
} from "./session";

test("a signed-out visitor who opens a staff page is sent to sign in", async ({ page }) => {
  for (const path of ["/calendar", "/clients", "/team"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/auth$/);
  }
});

test("a trainer who opens an owner page is sent to the calendar", async ({ page }) => {
  await signInWithStubbedTurnstile(page, studioA.trainer.email, seedPassword);
  for (const path of ["/team", "/services", "/settings"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/calendar/);
  }
});

test("the owner's calendar and client list show only their own studio", async ({ page }) => {
  await signInWithStubbedTurnstile(page, studioA.owner.email, seedPassword);
  const ownClient = studioA.clients[0]!.name;
  const otherClients = studioB.clients.map((c) => c.name);

  await fixTodayInSeededWeek(page);
  await page.goto(calendarWeek(SEEDED_WEEK));
  // The calendar renders a mobile and a desktop layout; only one is visible.
  await expect(page.getByText(ownClient).visible().first()).toBeVisible();
  for (const name of otherClients) await expect(page.getByText(name)).toHaveCount(0);

  await page.goto("/clients");
  await expect(page.getByText(ownClient)).toBeVisible();
  for (const name of otherClients) await expect(page.getByText(name)).toHaveCount(0);
});
