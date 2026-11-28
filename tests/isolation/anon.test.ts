import { describe, test } from "vitest";
import { anonClient, expectNoRows } from "./clients";

// A visitor with only the publishable key, as on the public booking page, asking the Data
// API for every row of each table, not only studio B's (cross-studio.test.ts has the anon
// writes). Public booking itself goes through server functions (M3c), not these tables.
const anon = anonClient();

const tables = ["studios", "studio_members", "services", "clients", "appointments"] as const;

describe("anon", () => {
  test.each(tables)("cannot read any row of %s", async (table) => {
    expectNoRows(await anon.from(table).select("*"));
  });
});
