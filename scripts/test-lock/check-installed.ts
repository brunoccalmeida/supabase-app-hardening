// SessionStart check (#120): says when the installed lock is missing or differs from the repository
// (a list that grew under option B, or a changed hook), so a stale lock is never trusted silently.
// Plain stdout enters Claude's context; it never fails the session start.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  HOOK_BUNFIG,
  HOOK_DIR,
  SETTINGS_FILE,
  expectedLockedList,
  expectedSettings,
} from "./paths";

const here = dirname(fileURLToPath(import.meta.url));

const read = (path: string) => (existsSync(path) ? readFileSync(path, "utf8") : undefined);
const expected: [string, string][] = [
  [SETTINGS_FILE, expectedSettings(process.cwd())],
  [join(HOOK_DIR, "locked-paths.json"), expectedLockedList()],
  [HOOK_BUNFIG, ""],
  [join(HOOK_DIR, "lock.ts"), readFileSync(join(here, "lock.ts"), "utf8")],
  [join(HOOK_DIR, "hook.ts"), readFileSync(join(here, "hook.ts"), "utf8")],
];
const stale = expected.filter(([path, content]) => read(path) !== content).map(([path]) => path);

if (process.platform === "win32" && stale.length > 0) {
  console.log(
    `Acceptance-test lock (#120) NOT in step with the repository; tell the owner to run, as administrator, \`bun scripts/test-lock/install.ts\`. Missing or different:\n` +
      stale.map((path) => `  ${path}`).join("\n"),
  );
}
