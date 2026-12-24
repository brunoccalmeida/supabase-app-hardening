// CI gate for #156: `bun scripts/build-warnings/check.ts <file>` fails when <file>, the stderr of
// `bun run --silent build`, holds a line that is not an accepted warning. Vite, Rolldown, Nitro and
// the plugins send warnings to stderr by different loggers, and no option of Vite covers them all.
// A warning a tool prints to stdout is not seen.
import { readFileSync } from "node:fs";
import { triage } from "./triage";

const path = process.argv[2];
if (!path) throw new Error("Usage: bun scripts/build-warnings/check.ts <build stderr file>");

const { unlisted, unused } = triage(readFileSync(path, "utf8"));
if (unlisted.length > 0) {
  console.error(
    `The build printed warnings nobody triaged. Fix each at its source, or accept it with a reason in scripts/build-warnings/triage.ts:\n` +
      unlisted.map((line) => `  ${line}`).join("\n"),
  );
}
// Also catches a build whose stderr was not captured, which would otherwise pass with nothing read.
if (unused.length > 0) {
  console.error(
    `The build no longer prints these accepted warnings; remove them from scripts/build-warnings/triage.ts: ${unused.join(", ")}`,
  );
}
if (unlisted.length > 0 || unused.length > 0) process.exit(1);
console.log("Every warning of the build is an accepted one.");
