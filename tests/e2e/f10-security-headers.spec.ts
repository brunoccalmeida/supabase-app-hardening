// F-10 (docs/AUDIT_REPORT.md): the security headers the Worker sends, judged by what the browser
// does with them as well as by their text. Static assets get theirs from public/_headers, which
// the dev server does not apply: CI checks those on the production build (job dast, "Serve the
// build").
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test, type Page } from "@playwright/test";
import { studioA } from "../../scripts/seed/data";
import { E2E_BASE_URL } from "./base-url";
import { seedPassword } from "./db";
import { calendarWeek, fixTodayInSeededWeek, SEEDED_WEEK, signIn } from "./session";

const PUBLIC_PAGES = ["/auth", `/book/${studioA.slug}`, "/no-such-page"];

function directives(csp: string | undefined): Record<string, string[]> {
  return Object.fromEntries(
    (csp ?? "").split(";").map((directive) => {
      const [name, ...sources] = directive.trim().split(/\s+/);
      return [name, sources];
    }),
  );
}

// Every resource, script or style the policy blocks, in any document the page opens.
async function recordViolations(page: Page): Promise<string[]> {
  const violations: string[] = [];
  await page.exposeFunction("recordCspViolation", (violation: string) => {
    violations.push(violation);
  });
  await page.addInitScript((appOrigin) => {
    // Not in Turnstile's own frame, which Cloudflare's policy rules
    if (location.origin !== appOrigin) return;
    document.addEventListener("securitypolicyviolation", (e) => {
      const { recordCspViolation } = window as unknown as {
        recordCspViolation: (violation: string) => void;
      };
      recordCspViolation(
        `${location.pathname}: ${e.effectiveDirective} blocked ${e.blockedURI} (${e.sourceFile}:${e.lineNumber})`,
      );
    });
  }, E2E_BASE_URL);
  return violations;
}

for (const path of PUBLIC_PAGES) {
  test(`${path} carries the security headers`, async ({ request }) => {
    const first = (await request.get(path)).headers();
    const csp = directives(first["content-security-policy"]);
    expect(csp).toMatchObject({
      "default-src": ["'self'"],
      "object-src": ["'none'"],
      "base-uri": ["'none'"],
      "frame-ancestors": ["'none'"],
    });
    for (const directive of ["script-src", "style-src"]) {
      expect(csp[directive], directive).toContainEqual(expect.stringMatching(/^'nonce-.{22,}'$/));
      expect(csp[directive], directive).not.toContain("'unsafe-inline'");
      expect(csp[directive], directive).not.toContain("'unsafe-eval'");
    }
    expect(first["x-content-type-options"]).toBe("nosniff");
    expect(first["referrer-policy"]).toBe("strict-origin-when-cross-origin");

    const second = (await request.get(path)).headers();
    expect(second["content-security-policy"], "a nonce serves one response").not.toBe(
      first["content-security-policy"],
    );
  });
}

test("another site cannot show the app in a frame", async ({ page }) => {
  // Another origin on this machine: from a public address, Chrome refuses to load localhost at all
  // (ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS), and the test would pass without the header.
  const attacker = createServer((_, response) => {
    response.setHeader("content-type", "text/html");
    response.end(`<iframe src="${E2E_BASE_URL}/auth"></iframe>`);
  });
  await new Promise<void>((resolve) => attacker.listen(0, "127.0.0.1", resolve));
  try {
    await page.goto(`http://127.0.0.1:${(attacker.address() as AddressInfo).port}/`);
    // The browser puts its own error page where the app would be
    await expect.poll(() => page.frames()[1]?.url()).toBe("chrome-error://chromewebdata/");
  } finally {
    attacker.close();
  }
});

test("an inline script without the response's nonce does not run", async ({ page }) => {
  await page.goto("/auth");
  const ran = await page.evaluate(() => {
    const script = document.createElement("script");
    script.textContent = "window.injectedScriptRan = true";
    document.body.append(script);
    return "injectedScriptRan" in window;
  });
  expect(ran).toBe(false);
});

test("the policy blocks nothing the app uses", async ({ page }) => {
  const violations = await recordViolations(page);

  // Public page
  await page.goto(`/book/${studioA.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Google Fonts: the stylesheet loaded and the browser could fetch a face from it
  expect(
    await page.evaluate(async () => (await document.fonts.load("16px Inter")).length),
  ).toBeGreaterThan(0);

  // Sign-in also waits for Turnstile, then talks to the Supabase API
  await signIn(page, studioA.owner.email, seedPassword);
  await fixTodayInSeededWeek(page);
  await page.goto(calendarWeek(SEEDED_WEEK));
  // A dialog and a select inject their own styles when they open
  await page.getByRole("button", { name: "New appointment" }).click();
  const dialog = page.getByRole("dialog", { name: "New appointment" });
  await dialog.getByRole("combobox", { name: "Client" }).click();
  await page.getByRole("option", { name: studioA.clients[0]!.name }).click();
  await expect(dialog.getByRole("combobox", { name: "Client" })).toHaveText(
    studioA.clients[0]!.name,
  );
  // Each page is judged once its data is on screen
  for (const [path, loaded] of [
    ["/clients", page.getByText(studioA.clients[0]!.name)],
    ["/team", page.getByText(studioA.trainer.displayName)],
    ["/services", page.getByText(studioA.services[0]!.name)],
    ["/settings", page.getByLabel("Booking link")],
  ] as const) {
    await page.goto(path);
    await expect(loaded.first(), path).toBeVisible();
  }

  // Positive control: the recorder sees a deliberate violation, the only one of the journey
  await page.evaluate(() => {
    const script = document.createElement("script");
    script.textContent = "window.injectedScriptRan = true";
    document.body.append(script);
  });
  await expect.poll(() => violations.length).toBeGreaterThan(0);
  expect(violations).toEqual([
    expect.stringMatching(/^\/settings: script-src-elem blocked inline /),
  ]);
});
