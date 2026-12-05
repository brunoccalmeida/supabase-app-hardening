import { describe, expect, it } from "vitest";
import { findOutOfOrder } from "./order";

const onMain = [
  "20261128223351_appointments_no_trainer_overlap.sql",
  "20261130190000_trainer_reads_own_membership.sql",
];

describe("findOutOfOrder", () => {
  it("accepts a migration later than every one on main", () => {
    expect(findOutOfOrder(onMain, [...onMain, "20261205120000_next.sql"])).toEqual([]);
  });

  it("rejects a migration that sorts before the latest one on main (#44)", () => {
    expect(findOutOfOrder(onMain, [...onMain, "20261128214246_booking_rate_limit.sql"])).toEqual([
      "20261128214246_booking_rate_limit.sql",
    ]);
  });

  it("rejects a migration with the same timestamp as the latest one on main", () => {
    expect(findOutOfOrder(onMain, [...onMain, "20261130190000_other.sql"])).toEqual([
      "20261130190000_other.sql",
    ]);
  });

  it("reports only the added migrations that are out of order", () => {
    expect(
      findOutOfOrder(onMain, [
        ...onMain,
        "20261201000000_ok.sql",
        "20261129000000_late.sql",
        "20261127000000_later.sql",
      ]),
    ).toEqual(["20261129000000_late.sql", "20261127000000_later.sql"]);
  });

  it("accepts a pull request that adds no migration", () => {
    expect(findOutOfOrder(onMain, onMain)).toEqual([]);
  });

  it("accepts any first migration when main has none", () => {
    expect(findOutOfOrder([], ["20200101000000_first.sql"])).toEqual([]);
  });

  it("refuses a file whose name has no timestamp prefix", () => {
    expect(() => findOutOfOrder(onMain, [...onMain, "fix_policies.sql"])).toThrow(
      /fix_policies\.sql/,
    );
  });
});
