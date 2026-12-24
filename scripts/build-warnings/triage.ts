import { stripVTControlCharacters } from "node:util";

// Build warnings read and accepted, each with its reason (#156). `line` matches a whole line, so a
// known warning that starts to say something new is reported again.
const ACCEPTED = [
  {
    // @lovable.dev/vite-tanstack-config 2.28.0 always adds this plugin (2.32.2, the latest on
    // 2026-12-24, too) and has no option to leave it out. Vite resolves the paths either way.
    // https://unpkg.com/@lovable.dev/vite-tanstack-config@2.32.2/dist/index.js (vite-tsconfig-paths)
    name: "vite-tsconfig-paths",
    line: /^The plugin "vite-tsconfig-paths" is detected\. Vite now supports tsconfig paths resolution natively via the resolve\.tsconfigPaths option\. You can remove the plugin and set resolve\.tsconfigPaths: true in your Vite config instead\.$/,
  },
  {
    // Nitro 3.0.260603-beta sets both options for the Cloudflare preset; the ignored one is `false`,
    // which is what codeSplitting does anyway. Nitro 3.0.26122300 no longer passes it to Rolldown:
    // remove this entry with that upgrade. consola prints backticks and `[warn]` in CI, colors and
    // `WARN` on a developer machine.
    // The installed nitro/vite deletes the option only when it is true; the new one always does:
    // https://unpkg.com/nitro@3.0.26122300/dist/_chunks/nitro6.mjs (delete outputConfig.…)
    name: "inlineDynamicImports",
    line: /^(\[warn\]|WARN) +`?inlineDynamicImports`? option is ignored because the `?codeSplitting`? option is specified\.$/,
  },
];

/**
 * Sorts what a build wrote to stderr: the lines no entry accepts, and the entries that matched no
 * line. Any line counts, because warnings share no format: Vite's own have no "warn" in them.
 */
export function triage(stderr: string): { unlisted: string[]; unused: string[] } {
  const lines = stripVTControlCharacters(stderr)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
  return {
    unlisted: lines.filter((line) => !ACCEPTED.some((entry) => entry.line.test(line))),
    unused: ACCEPTED.filter((entry) => !lines.some((line) => entry.line.test(line))).map(
      (entry) => entry.name,
    ),
  };
}
