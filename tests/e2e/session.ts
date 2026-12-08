import { expect, type Page } from "@playwright/test";

// /auth is server-rendered: a click before React hydrates the form submits it natively and
// reloads the page (observed in M6, URL "/auth?"). React has no public "hydrated" signal; the
// one observable mark is the props key it attaches to a hydrated DOM node, an internal name
// that a React upgrade may change, so this fails loudly (timeout) rather than passing.
export async function waitForHydratedForm(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const form = document.querySelector("form");
    return !!form && Object.keys(form).some((key) => key.startsWith("__reactProps$"));
  });
}

// Signs in through the app's own form and waits for the calendar, where every sign-in lands.
export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/auth");
  await waitForHydratedForm(page);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/calendar/);
}

// A Monday-based week (YYYY-MM-DD) for the calendar's ?week= search param.
export const calendarWeek = (monday: string) => `/calendar?week=${monday}`;

// Both studios have seeded appointments in this week (scripts/seed/data.ts).
export const SEEDED_WEEK = "2026-12-07";

// What the calendar shows still follows the browser's date: on phones it shows one day, today
// if today is in the week, otherwise Monday, and it highlights today (#141). Fixing the browser's
// "now" at the seeded week's Monday makes the page the same on any date. setFixedTime fixes
// Date.now and new Date() and keeps timers running, for the whole browser context
// (https://playwright.dev/docs/api/class-clock); /_authenticated renders only in the browser
// (ssr: false), so the server's real date does not disagree with it.
export async function fixTodayInSeededWeek(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date(`${SEEDED_WEEK}T12:00:00Z`));
}
