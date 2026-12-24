import { expect, type Page } from "@playwright/test";
import { DUMMY_TURNSTILE_TOKEN } from "../../scripts/seed/turnstile";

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

// The forms enable their button only once Turnstile has handed out a token. A test that waits for
// that button says so when it stays disabled, instead of blaming the journey (#176).
export const NO_TURNSTILE_TOKEN =
  "Turnstile handed out no token, so the button stayed disabled: did challenges.cloudflare.com answer?";

// Signs in through the app's own form and waits for the calendar, where every sign-in lands. The
// widget is Cloudflare's own: the F-10 test relies on that to see that the Content-Security-Policy
// lets it run. Journeys that are not about the bot check use signInWithStubbedTurnstile.
export async function signIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/auth");
  await waitForHydratedForm(page);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  const submit = page.getByRole("button", { name: "Sign in" });
  // Below the test's own 30 s, which would end the test before this message.
  await expect(submit, NO_TURNSTILE_TOKEN).toBeEnabled({ timeout: 15_000 });
  await submit.click();
  await expect(page).toHaveURL(/\/calendar/);
}

// The part of Turnstile's script that @marsidev/react-turnstile calls on this page, handing out
// the token the test site key would.
const TURNSTILE_STUB = `
  window.turnstile = {
    render(container, options) {
      setTimeout(() => options.callback(${JSON.stringify(DUMMY_TURNSTILE_TOKEN)}));
      return "stub";
    },
    reset() {},
    remove() {},
  };
  window.onloadTurnstileCallback();
`;

// Signs in with the browser's requests to Cloudflare answered here, for journeys that are not
// about the bot check, so a widget that does not load there does not fail them (#176): "Avoid
// testing third-party dependencies" (https://playwright.dev/docs/best-practices). Auth still
// requires the token and checks it with Cloudflare's Siteverify, from its own container.
export async function signInWithStubbedTurnstile(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.fulfill({ contentType: "text/javascript", body: TURNSTILE_STUB }),
  );
  await signIn(page, email, password);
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
