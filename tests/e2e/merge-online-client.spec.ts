// Journey (#75): the owner merges an online client record into the studio's existing client.
// Judged by the rows in the database, not by the screen (AGENTS.md, invariant 4).
import { expect, test } from "@playwright/test";
import { studioA } from "../../scripts/seed/data";
import { observer, seedPassword } from "./db";
import { signInWithStubbedTurnstile } from "./session";

const onlineClientId = "a0000000-0000-4000-8000-000000000c77";
const appointmentId = "a0000000-0000-4000-8000-0000000a0a77";
const casey = studioA.clients[0]!;

// The appointment by its own ID: after the merge it belongs to a seeded client.
async function removeFixtures() {
  const appointment = await observer.from("appointments").delete().eq("id", appointmentId);
  if (appointment.error) throw new Error(`cleanup failed: ${appointment.error.message}`);
  const client = await observer.from("clients").delete().eq("id", onlineClientId);
  if (client.error) throw new Error(`cleanup failed: ${client.error.message}`);
}

// Named after the project, as everything the E2E tests create: desktop and mobile run it.
const onlineName = () => `E2E Online Client ${test.info().project.name}`;

test.beforeEach(async () => {
  await removeFixtures();
  const client = await observer
    .from("clients")
    .insert({ id: onlineClientId, studio_id: studioA.id, name: onlineName(), source: "online" });
  if (client.error) throw new Error(`fixture client: ${client.error.message}`);
  const appointment = await observer.from("appointments").insert({
    id: appointmentId,
    studio_id: studioA.id,
    client_id: onlineClientId,
    service_id: studioA.services[0]!.id,
    trainer_id: studioA.trainer.id,
    starts_at: "2030-01-08T07:00:00Z",
    notes: "Booked online",
  });
  if (appointment.error) throw new Error(`fixture appointment: ${appointment.error.message}`);
});
test.afterEach(removeFixtures);

test("the owner merges an online record into an existing client", async ({ page }) => {
  await signInWithStubbedTurnstile(page, studioA.owner.email, seedPassword);
  await page.goto("/clients");

  await page.getByRole("button", { name: new RegExp(onlineName()) }).click();
  const dialog = page.getByRole("dialog", { name: "Edit client" });
  await dialog.getByRole("combobox", { name: "Existing client" }).click();
  await page.getByRole("option", { name: new RegExp(casey.name) }).click();
  page.once("dialog", (confirm) => void confirm.accept());
  await dialog.getByRole("button", { name: "Merge" }).click();
  await expect(dialog).toBeHidden();

  await expect
    .poll(async () => {
      const { data } = await observer
        .from("appointments")
        .select("client_id")
        .eq("id", appointmentId);
      return data;
    })
    .toEqual([{ client_id: casey.id }]);
  const { data } = await observer.from("clients").select("id").eq("id", onlineClientId);
  expect(data).toEqual([]);
});
