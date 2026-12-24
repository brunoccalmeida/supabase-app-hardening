// Journey: a new user signs up, creates a studio, signs out and signs back in. The local stack
// does not require e-mail confirmation (supabase/config.jsonc), so sign-up returns a session.
import { expect, test } from "@playwright/test";
import { deleteUsersByEmail, E2E_DOMAIN, observer, seedPassword } from "./db";
import { NO_TURNSTILE_TOKEN, signIn, waitForHydratedForm } from "./session";

// From the environment, as every test credential (AGENTS.md, "Segurança"); the seed password
// already meets the 15-character minimum (F-9).
const PASSWORD = `${seedPassword}-signup`;

test.describe("sign-up and sign-in", () => {
  let email: string;

  test.beforeEach(async () => {
    email = `signup.${test.info().project.name}@${E2E_DOMAIN}`;
    await deleteUsersByEmail([email]);
  });
  test.afterEach(async () => {
    await deleteUsersByEmail([email]);
  });

  test("a new user creates a studio, signs out and signs back in to it", async ({
    page,
  }, testInfo) => {
    const studioName = `E2E Studio ${test.info().project.name}`;
    await page.goto("/auth");
    await waitForHydratedForm(page);
    await page.getByRole("button", { name: "New here? Create an account" }).click();
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(PASSWORD);
    const submit = page.getByRole("button", { name: "Sign up" });
    // Below the test's own 30 s, as in signIn.
    await expect(submit, NO_TURNSTILE_TOKEN).toBeEnabled({ timeout: 15_000 });
    await submit.click();

    await expect(page).toHaveURL(/\/setup$/);
    await page.getByLabel("Studio name").fill(studioName);
    await page.getByLabel("Address").fill("1 Test Street");
    await page.getByRole("button", { name: "Create studio" }).click();
    await expect(page).toHaveURL(/\/calendar/);
    await expect(page.getByText(studioName)).toBeVisible();

    const { data: users } = await observer.auth.admin.listUsers({ perPage: 1000 });
    const user = users.users.find((u) => u.email === email);
    expect(user, `${email} exists in auth.users`).toBeDefined();
    const studios = await observer.from("studios").select("name").eq("owner_id", user!.id);
    expect(studios.data).toEqual([{ name: studioName }]);
    const members = await observer.from("studio_members").select("role").eq("user_id", user!.id);
    expect(members.data).toEqual([{ role: "owner" }]);

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/auth$/);
    await signIn(page, email, PASSWORD);
    await expect(page.getByText(studioName)).toBeVisible();
  });
});
