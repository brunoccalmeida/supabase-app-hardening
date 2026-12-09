// Where install.ts puts the lock, and what it writes there; shared with check-installed.ts.
import { join } from "node:path";
import { buildManagedSettings } from "./lock";
import { LOCKED_PATHS } from "./locked-paths";

// Managed settings on Windows, and the drop-in directory beside them
// (https://code.claude.com/docs/en/managed-settings.md, "Deploy a managed settings file").
const MANAGED_DIR = "C:\\Program Files\\ClaudeCode";
export const SETTINGS_FILE = join(
  MANAGED_DIR,
  "managed-settings.d",
  "supabase-app-hardening-test-lock.json",
);
export const HOOK_DIR = join(MANAGED_DIR, "test-lock", "supabase-app-hardening");

// Bun reads the bunfig.toml of the folder it runs in, whose `preload` runs before the script and
// can exit it; the hook runs in the project, so it is pointed at an empty one beside it.
export const HOOK_BUNFIG = join(HOOK_DIR, "bunfig.toml");

export function expectedSettings(repoRoot: string): string {
  const posix = (path: string) => path.replaceAll("\\", "/");
  const hookCommand = `bun --config="${posix(HOOK_BUNFIG)}" "${posix(join(HOOK_DIR, "hook.ts"))}"`;
  return JSON.stringify(buildManagedSettings(repoRoot, LOCKED_PATHS, hookCommand), null, 2) + "\n";
}

export const expectedLockedList = () => JSON.stringify(LOCKED_PATHS, null, 2) + "\n";
