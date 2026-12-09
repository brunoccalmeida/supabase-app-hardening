// The public booking page is server-rendered, so the dates it shows must come out the same on
// the server and in the visitor's browser, whatever the browser's locale (#103). German is
// chosen as a locale the dev server is unlikely to default to; the maintainer's machine is pt-BR,
// and a server that did default to German would let this test pass on the defect.
import { expect, test } from "@playwright/test";
import { studioA } from "../../scripts/seed/data";

test.use({ locale: "de-DE" });

// A date button: weekday, day, and the month for screen readers.
const DATE_BUTTON = "button:has(> span.sr-only)";
const ENGLISH_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

test("the booking page hydrates without a mismatch when the browser locale differs from the server's", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto(`/book/${studioA.slug}`);
  // Positive control: wait until React owns the date buttons (see waitForHydratedForm in
  // session.ts for the internal key), so a hydration error would already have been reported.
  await page.waitForFunction((selector) => {
    const button = document.querySelector(selector);
    return !!button && Object.keys(button).some((key) => key.startsWith("__reactProps$"));
  }, DATE_BUTTON);

  const weekdays = page.locator(`${DATE_BUTTON} > span:first-child`);
  await expect(weekdays).toHaveCount(14);
  expect(errors.filter((text) => /hydrat/i.test(text))).toEqual([]);
  // The page's text is English (<html lang="en">), so its dates are too.
  for (const weekday of await weekdays.allTextContents()) {
    expect(ENGLISH_WEEKDAYS).toContain(weekday);
  }
});
