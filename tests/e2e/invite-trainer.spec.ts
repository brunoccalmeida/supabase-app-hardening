// Journey: the owner invites a trainer, who opens the e-mail link, creates a password and
// accepts the pending invitation (F-5: joining takes the invitee's own acceptance). The e-mail is
// the one Auth sent, read from Mailpit; membership is judged by the database.
import { expect, test } from "@playwright/test";
import { studioA } from "../../scripts/seed/data";
import { deleteUsersByEmail, E2E_DOMAIN, observer, seedPassword } from "./db";
import { deleteMessagesTo, onlyVerifyLinkTo } from "./mailpit";
import { signInWithStubbedTurnstile } from "./session";

// From the environment, as every test credential (AGENTS.md, "Segurança").
const INVITEE_PASSWORD = `${seedPassword}-invitee`;

async function removeFixtures(email: string) {
  await deleteUsersByEmail([email]);
  const { error } = await observer.from("studio_invitations").delete().eq("email", email);
  if (error) throw new Error(`could not delete invitations: ${error.message}`);
  await deleteMessagesTo(email);
}

test.describe("invite a trainer", () => {
  let email: string;

  test.beforeEach(async () => {
    email = `invitee.${test.info().project.name}@${E2E_DOMAIN}`;
    await removeFixtures(email);
  });
  test.afterEach(async () => {
    await removeFixtures(email);
  });

  test("the invited trainer joins the studio only after accepting", async ({ page, browser }) => {
    await signInWithStubbedTurnstile(page, studioA.owner.email, seedPassword);
    await page.goto("/team");
    await page.getByRole("button", { name: "Invite trainer" }).click();
    const dialog = page.getByRole("dialog", { name: "Invite a trainer" });
    await dialog.getByLabel("Name").fill("Invited Trainer");
    await dialog.getByLabel("Email").fill(email);
    await dialog.getByRole("button", { name: "Send invitation" }).click();
    await expect(dialog).toBeHidden();

    await expect
      .poll(
        async () =>
          (await observer.from("studio_invitations").select("studio_id").eq("email", email)).data,
      )
      .toEqual([{ studio_id: studioA.id }]);

    // The invitee opens the link in a browser of their own, with no session of the owner. The
    // new context inherits the project's `use` options (playwright.dev/docs/test-use-options).
    const invitee = await (await browser.newContext()).newPage();
    await invitee.goto(await onlyVerifyLinkTo(email));
    await expect(invitee).toHaveURL(/\/set-password/);
    await invitee.getByLabel("Password").fill(INVITEE_PASSWORD);
    await invitee.getByRole("button", { name: "Join studio" }).click();

    // Not a member yet: the invitation waits on the setup page.
    await expect(invitee).toHaveURL(/\/setup$/);
    const { data: users } = await observer.auth.admin.listUsers({ perPage: 1000 });
    const user = users.users.find((u) => u.email === email);
    expect(user, `${email} exists in auth.users`).toBeDefined();
    const before = await observer
      .from("studio_members")
      .select("studio_id")
      .eq("user_id", user!.id);
    expect(before.data).toEqual([]);

    await invitee.getByRole("button", { name: "Accept" }).click();
    await expect(invitee).toHaveURL(/\/calendar/);
    await expect(invitee.getByText(`${studioA.name} · Trainer`)).toBeVisible();

    const after = await observer
      .from("studio_members")
      .select("studio_id, role")
      .eq("user_id", user!.id);
    expect(after.data).toEqual([{ studio_id: studioA.id, role: "trainer" }]);
  });
});
