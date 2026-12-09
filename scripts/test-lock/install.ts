// Installs the acceptance-test lock (#120) as managed settings, which no project or user setting
// overrides. Run by the owner from an elevated terminal at the repository root:
//   bun scripts/test-lock/install.ts
// Writing under C:\Program Files needs administrator rights, which the agent does not have.
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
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

if (process.platform !== "win32")
  throw new Error("The lock installs into Windows managed settings only.");

mkdirSync(HOOK_DIR, { recursive: true });
copyFileSync(join(here, "lock.ts"), join(HOOK_DIR, "lock.ts"));
copyFileSync(join(here, "hook.ts"), join(HOOK_DIR, "hook.ts"));
writeFileSync(join(HOOK_DIR, "locked-paths.json"), expectedLockedList());
writeFileSync(HOOK_BUNFIG, "");
mkdirSync(dirname(SETTINGS_FILE), { recursive: true });
writeFileSync(SETTINGS_FILE, expectedSettings(process.cwd()));
console.log(
  `Installed the lock in ${SETTINGS_FILE} and ${HOOK_DIR}. Restart Claude Code to load it.`,
);
