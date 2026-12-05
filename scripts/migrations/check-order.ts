// CI gate for #50: `bun scripts/migrations/check-order.ts <base>` fails when HEAD adds a migration
// that does not sort after every migration in <base>. In CI, <base> is HEAD^1: the first parent of
// a pull request's test merge commit is the tip of main it was merged with, and the first parent
// of a squash commit on main is the previous tip of main.
import { execFileSync } from "node:child_process";
import { findOutOfOrder } from "./order";

const DIR = "supabase/migrations";

function migrationsAt(ref: string): string[] {
  try {
    return execFileSync("git", ["ls-tree", "--name-only", `${ref}:${DIR}`], { encoding: "utf8" })
      .split("\n")
      .filter(Boolean);
  } catch (error) {
    throw new Error(`Cannot list ${DIR} at ${ref}; is ${ref} fetched?`, { cause: error });
  }
}

const base = process.argv[2];
if (!base) throw new Error("Usage: bun scripts/migrations/check-order.ts <base ref>");

const outOfOrder = findOutOfOrder(migrationsAt(base), migrationsAt("HEAD"));
if (outOfOrder.length > 0) {
  console.error(
    `These migrations do not sort after the latest one in ${base}; rename them with a later timestamp:\n` +
      outOfOrder.map((name) => `  ${DIR}/${name}`).join("\n"),
  );
  process.exit(1);
}
console.log(`Every migration added since ${base} sorts after the latest one there.`);
