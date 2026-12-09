// CI visibility for #120: `bun scripts/test-lock/summarize-changes.ts <base>` lists, in the job
// summary and as a warning, the locked files that HEAD changed since <base>. It does not fail:
// the owner decides at merge, and a check the agent could satisfy itself would enforce nothing.
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { changedLockedPaths } from "./lock";
import { LOCKED_PATHS } from "./locked-paths";

const base = process.argv[2];
if (!base) throw new Error("Usage: bun scripts/test-lock/summarize-changes.ts <base ref>");
const summary = process.env["GITHUB_STEP_SUMMARY"];
if (!summary) throw new Error("GITHUB_STEP_SUMMARY is not set; run this in GitHub Actions.");

const changed = execFileSync("git", ["diff", "--name-only", "--no-renames", base, "HEAD"], {
  encoding: "utf8",
})
  .split("\n")
  .filter(Boolean);
const touched = changedLockedPaths(changed, LOCKED_PATHS);

const report =
  touched.length === 0
    ? "### Acceptance-test lock (#120)\n\nNo locked test and no lock script changed.\n"
    : "### Acceptance-test lock (#120)\n\n**Locked tests or lock scripts changed; review them before merging:**\n\n" +
      touched.map((path) => `- \`${path}\``).join("\n") +
      "\n";
appendFileSync(summary, report);
for (const path of touched)
  console.log(`::warning file=${path}::Locked acceptance test or lock script changed (#120)`);
console.log(report);
