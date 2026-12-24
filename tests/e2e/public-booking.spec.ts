// Journey (#104): a visitor books on the public page, through the Turnstile widget (F-8), and the
// owner finds the booking with the online client badge (F-6). Judged by the rows in the
// database, not by the screen (AGENTS.md, invariant 4).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { studioA } from "../../scripts/seed/data";
import { newVisitorIp } from "../support/visitor-ip";
import { E2E_BASE_URL } from "./base-url";
import { E2E_DOMAIN, observer, seedPassword } from "./db";
import { calendarWeek, NO_TURNSTILE_TOKEN, signInWithStubbedTurnstile } from "./session";

const WCAG_A_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
const intro = studioA.services.find((s) => s.name === "Intro session");
if (!intro) throw new Error("seed changed: studio A has no Intro session");
const trainer = studioA.trainer;
// What the client select shows next to a record createBooking made (F-6, calendar.tsx).
const ONLINE_BADGE = "(booked online, e-mail not confirmed)";

// The page lists 14 days from today in the studio's time zone (UTC in the seed). The next
// Monday at least two days ahead is in that list, has no slot in the past, and lies in a later
// week than today, so the calendar on a phone opens on it without fixing the browser's clock
// (see fixTodayInSeededWeek in session.ts).
function bookingMonday(): { date: string; daysAhead: number } {
  const day = new Date();
  day.setUTCHours(0, 0, 0, 0);
  let daysAhead = 2;
  day.setUTCDate(day.getUTCDate() + daysAhead);
  while (day.getUTCDay() !== 1) {
    day.setUTCDate(day.getUTCDate() + 1);
    daysAhead++;
  }
  return { date: day.toISOString().slice(0, 10), daysAhead };
}

// Named after the project, as everything the E2E tests create: desktop and mobile run it.
const visitor = () => {
  const project = test.info().project.name;
  return {
    name: `E2E Visitor ${project}`,
    email: `visitor-${project}@${E2E_DOMAIN}`,
    phone: "555-0199",
  };
};

// createBooking writes rows with no fixed ID: found by the visitor's e-mail, appointments first.
async function removeBooking(email: string) {
  const { data, error } = await observer.from("clients").select("id").eq("email", email);
  if (error) throw new Error(`observer could not read clients: ${error.message}`);
  const ids = data.map((c) => c.id);
  const appointments = await observer.from("appointments").delete().in("client_id", ids);
  if (appointments.error) throw new Error(`cleanup failed: ${appointments.error.message}`);
  const clients = await observer.from("clients").delete().in("id", ids);
  if (clients.error) throw new Error(`cleanup failed: ${clients.error.message}`);
}

// Each test is a new visitor to the per-visitor limit (F-8), which lasts an hour and would
// otherwise carry over between projects and runs. Only requests to the app carry the header,
// as Cloudflare's edge would set it; the widget's own requests go out untouched.
async function actAsNewVisitor(page: Page) {
  const ip = newVisitorIp();
  await page.route(`${E2E_BASE_URL}/**`, (route) =>
    route.continue({ headers: { ...route.request().headers(), "cf-connecting-ip": ip } }),
  );
}

test.beforeEach(async () => removeBooking(visitor().email));
test.afterEach(async () => removeBooking(visitor().email));

test("a visitor books online and the owner sees the online client badge", async ({ page }) => {
  // Two journeys, the visitor's and the owner's, each with a real Siteverify call over the
  // internet, and an axe scan: 15 to 21 s in local runs, and twice over the default 30 s on a
  // freshly started dev server. slow() triples the timeout
  // (https://playwright.dev/docs/api/class-test#test-slow).
  test.slow();
  const { date, daysAhead } = bookingMonday();
  const me = visitor();
  await actAsNewVisitor(page);
  await page.goto(`/book/${studioA.slug}`);
  // Server-rendered: a click before React owns the buttons does nothing. Same mark as
  // waitForHydratedForm in session.ts.
  await page.waitForFunction(() => {
    const button = document.querySelector("button[aria-pressed]");
    return !!button && Object.keys(button).some((key) => key.startsWith("__reactProps$"));
  });

  // The page scrolls only vertically: wider content makes a phone widen its layout viewport, and
  // the date strip's hidden month labels once did (an absolute span outside its scroll container).
  expect(await page.evaluate(() => document.documentElement.scrollWidth), "page width").toBe(
    page.viewportSize()!.width,
  );

  await page.getByRole("button", { name: new RegExp(intro.name) }).click();
  await page.getByRole("button", { name: trainer.displayName }).click();
  const day = page.locator("button:has(> span.sr-only)").nth(daysAhead);
  await expect(day.locator("span").first()).toHaveText("Mon");
  await day.click();
  const slot = page.getByRole("button", { name: /^\d{2}:\d{2} (AM|PM)$/ }).first();
  const time = await slot.textContent();
  await slot.click();

  await page.getByLabel("Name").fill(me.name);
  await page.getByLabel("Email").fill(me.email);
  await page.getByLabel("Phone").fill(me.phone);
  // Enabled only once the widget has handed out a token (always-pass test key), so the scan
  // sees the form with the widget.
  const confirm = page.getByRole("button", { name: /^Confirm / });
  await expect(confirm, NO_TURNSTILE_TOKEN).toBeEnabled();
  const results = await new AxeBuilder({ page }).withTags(WCAG_A_AA).analyze();
  expect(
    results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })),
    "booking form",
  ).toEqual([]);
  await confirm.click();
  await expect(page.getByRole("heading", { name: "You're booked!" })).toBeVisible();

  await expect
    .poll(async () => {
      const { data } = await observer
        .from("clients")
        .select("studio_id, name, email, phone, source")
        .eq("email", me.email);
      return data;
    })
    .toEqual([{ studio_id: studioA.id, ...me, source: "online" }]);
  const { data: client } = await observer.from("clients").select("id").eq("email", me.email);
  const { data: appointments, error } = await observer
    .from("appointments")
    .select("studio_id, service_id, trainer_id, starts_at, status")
    .eq("client_id", client![0]!.id);
  if (error) throw new Error(`observer could not read appointments: ${error.message}`);
  expect(appointments).toHaveLength(1);
  expect(appointments[0]).toMatchObject({
    studio_id: studioA.id,
    service_id: intro.id,
    trainer_id: trainer.id,
    status: "booked",
  });
  // The slot the visitor clicked: the day, and the hour and minute in the studio's UTC.
  const startsAt = new Date(appointments[0]!.starts_at);
  expect(startsAt.toISOString().slice(0, 10)).toBe(date);
  expect(
    startsAt.toLocaleTimeString("en-US", { timeZone: "UTC", hour: "2-digit", minute: "2-digit" }),
  ).toBe(time);

  // The owner opens the booking from the calendar; the client field carries the badge.
  await page.unrouteAll();
  await signInWithStubbedTurnstile(page, studioA.owner.email, seedPassword);
  await page.goto(calendarWeek(date));
  await page.getByRole("button", { name: new RegExp(me.name) }).click();
  const edit = page.getByRole("dialog", { name: "Edit appointment" });
  await expect(edit.getByRole("combobox", { name: "Client" })).toHaveText(
    `${me.name} ${ONLINE_BADGE}`,
  );
});
