// Journey: the owner books an appointment in the staff calendar and cancels it. Each step is
// judged by the row in the database, not by the toast (AGENTS.md, invariant 4).
import { expect, test } from "@playwright/test";
import { studioA } from "../../scripts/seed/data";
import { observer, seedPassword } from "./db";
import { calendarWeek, signIn } from "./session";

// A week with no seeded appointments, so the new one is the only card in the calendar.
const EMPTY_WEEK = "2027-01-04";
const client = studioA.clients[0]!;
const service = studioA.services[0]!;

async function removeAppointments(marker: string) {
  const { error } = await observer.from("appointments").delete().eq("notes", marker);
  if (error) throw new Error(`could not delete appointments: ${error.message}`);
}

async function appointmentsMarked(marker: string) {
  const { data, error } = await observer
    .from("appointments")
    .select("studio_id, client_id, service_id, trainer_id, status")
    .eq("notes", marker);
  if (error) throw new Error(`observer could not read appointments: ${error.message}`);
  return data;
}

test.describe("create and cancel an appointment", () => {
  let marker: string;

  test.beforeEach(async () => {
    marker = `E2E appointment ${test.info().project.name}`;
    await removeAppointments(marker);
  });
  test.afterEach(async () => {
    await removeAppointments(marker);
  });

  test("the owner books an appointment and cancels it", async ({ page }) => {
    await signIn(page, studioA.owner.email, seedPassword);
    await page.goto(calendarWeek(EMPTY_WEEK));

    await page.getByRole("button", { name: "New appointment" }).click();
    const dialog = page.getByRole("dialog", { name: "New appointment" });
    await dialog.getByRole("combobox", { name: "Client" }).click();
    await page.getByRole("option", { name: client.name }).click();
    await dialog.getByRole("combobox", { name: "Service" }).click();
    await page.getByRole("option", { name: service.name }).click();
    await dialog.getByLabel("Notes").fill(marker);
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toBeHidden();

    await expect
      .poll(() => appointmentsMarked(marker))
      .toEqual([
        {
          studio_id: studioA.id,
          client_id: client.id,
          service_id: service.id,
          trainer_id: studioA.owner.id,
          status: "booked",
        },
      ]);

    await page.getByRole("button", { name: new RegExp(client.name) }).click();
    const edit = page.getByRole("dialog", { name: "Edit appointment" });
    await edit.getByRole("button", { name: "Cancel appointment" }).click();
    await expect(edit).toBeHidden();

    await expect
      .poll(async () => (await appointmentsMarked(marker)).map((a) => a.status))
      .toEqual(["cancelled"]);
  });
});
