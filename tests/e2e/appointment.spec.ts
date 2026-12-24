// Journey: the owner books an appointment in the staff calendar and cancels it. Each step is
// judged by the row in the database, not by the toast (AGENTS.md, invariant 4).
import { expect, test } from "@playwright/test";
import { studioA } from "../../scripts/seed/data";
import { observer, seedPassword } from "./db";
import { calendarWeek, fixTodayInSeededWeek, signInWithStubbedTurnstile } from "./session";

// A week with no seeded appointments, so the new one is the only card in the calendar. The
// browser's "today" is fixed in the seeded week, outside this one, so phones open it on Monday,
// the day the tests book, on any date (#141).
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
    await signInWithStubbedTurnstile(page, studioA.owner.email, seedPassword);
    await fixTodayInSeededWeek(page);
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

test.describe("save over a taken time", () => {
  let fixture: string;
  let marker: string;

  test.beforeEach(async () => {
    fixture = `E2E taken time ${test.info().project.name}`;
    marker = `E2E overlap ${test.info().project.name}`;
    // Every project's fixture, not only this one's: all of them take the same time, so one left
    // by an interrupted run of the other project would refuse this insert.
    const stale = await observer.from("appointments").delete().like("notes", "E2E taken time %");
    if (stale.error) throw new Error(`could not delete appointments: ${stale.error.message}`);
    await removeAppointments(marker);
    const { error } = await observer.from("appointments").insert({
      studio_id: studioA.id,
      trainer_id: studioA.owner.id,
      client_id: client.id,
      service_id: service.id,
      starts_at: `${EMPTY_WEEK}T10:00:00Z`,
      duration_minutes: service.durationMinutes,
      status: "booked",
      notes: fixture,
    });
    if (error) throw new Error(`could not insert the taken appointment: ${error.message}`);
  });
  test.afterEach(async () => {
    await removeAppointments(fixture);
    await removeAppointments(marker);
  });

  // The appointments_no_trainer_overlap constraint refuses the row (F-7); the owner reads why,
  // not PostgreSQL's text with the constraint name (#48).
  test("the owner reads why an overlapping appointment is refused", async ({ page }) => {
    await signInWithStubbedTurnstile(page, studioA.owner.email, seedPassword);
    await fixTodayInSeededWeek(page);
    await page.goto(calendarWeek(EMPTY_WEEK));

    await page.getByRole("button", { name: "New appointment" }).click();
    const dialog = page.getByRole("dialog", { name: "New appointment" });
    await dialog.getByRole("combobox", { name: "Client" }).click();
    await page.getByRole("option", { name: client.name }).click();
    await dialog.getByRole("combobox", { name: "Service" }).click();
    await page.getByRole("option", { name: service.name }).click();
    await dialog.getByLabel("Date").fill(EMPTY_WEEK);
    await dialog.getByLabel("Time").fill("10:00");
    await dialog.getByLabel("Notes").fill(marker);
    await dialog.getByRole("button", { name: "Save" }).click();

    // The toast's whole text, so PostgreSQL's message with the constraint name fails it. It is
    // also the sign that the save has answered, which the two checks below wait for.
    await expect(
      page.getByRole("region", { name: /Notifications/ }).getByRole("listitem"),
    ).toHaveText("This trainer already has an appointment at that time");
    await expect(dialog).toBeVisible();
    expect(await appointmentsMarked(marker)).toEqual([]);
  });

  test("the owner reads why rebooking a cancelled appointment into a taken time is refused", async ({
    page,
  }) => {
    const other = studioA.clients[1]!;
    const { error } = await observer.from("appointments").insert({
      studio_id: studioA.id,
      trainer_id: studioA.owner.id,
      client_id: other.id,
      service_id: service.id,
      starts_at: `${EMPTY_WEEK}T10:00:00Z`,
      duration_minutes: service.durationMinutes,
      status: "cancelled",
      notes: marker,
    });
    if (error) throw new Error(`could not insert the cancelled appointment: ${error.message}`);

    await signInWithStubbedTurnstile(page, studioA.owner.email, seedPassword);
    await fixTodayInSeededWeek(page);
    await page.goto(calendarWeek(EMPTY_WEEK));

    await page.getByRole("button", { name: new RegExp(other.name) }).click();
    const edit = page.getByRole("dialog", { name: "Edit appointment" });
    await edit.getByRole("combobox", { name: "Status" }).click();
    await page.getByRole("option", { name: "Booked" }).click();
    await edit.getByRole("button", { name: "Save" }).click();

    // As above, the toast is also the sign that the save has answered.
    await expect(
      page.getByRole("region", { name: /Notifications/ }).getByRole("listitem"),
    ).toHaveText("This trainer already has an appointment at that time");
    await expect(edit).toBeVisible();
    expect((await appointmentsMarked(marker)).map((a) => a.status)).toEqual(["cancelled"]);
  });
});
