import { describe, expect, it } from "vitest";
import { triage } from "./triage";

const ESC = "\u001b";
// The two accepted warnings as `bun run --silent build` printed them on 2026-12-24: on a developer
// machine, and in the CI log (consola prints `[warn]` there).
const TSCONFIG_PATHS = `${ESC}[33mThe plugin "vite-tsconfig-paths" is detected. Vite now supports tsconfig paths resolution natively via the ${ESC}[1mresolve.tsconfigPaths${ESC}[22m option. You can remove the plugin and set ${ESC}[1mresolve.tsconfigPaths: true${ESC}[22m in your Vite config instead.${ESC}[39m`;
const INLINE_LOCAL = `${ESC}[43m${ESC}[30m WARN ${ESC}[39m${ESC}[49m ${ESC}[36minlineDynamicImports${ESC}[39m option is ignored because the ${ESC}[36mcodeSplitting${ESC}[39m option is specified.`;
const INLINE_CI =
  "[warn] `inlineDynamicImports` option is ignored because the `codeSplitting` option is specified.";
const accepted = `${TSCONFIG_PATHS}\n\n${INLINE_CI}\n`;

describe("triage", () => {
  it.each([
    ["on a developer machine", `${TSCONFIG_PATHS}\n\n${INLINE_LOCAL}\n\n`],
    ["in CI", accepted],
    ["with CRLF line endings", accepted.replaceAll("\n", "\r\n")],
  ])("accepts the listed warnings as printed %s", (_, stderr) => {
    expect(triage(stderr)).toEqual({ unlisted: [], unused: [] });
  });

  it.each([
    [
      "the deprecation of #128",
      "[plugin tanstack-start-core::server-fn:client] src/lib/booking.functions.ts:16:31 createServerFn().inputValidator() is deprecated. Use createServerFn().validator() instead.",
    ],
    ["a line with no warning word", "Something nobody has read yet"],
    ["a listed warning with more text after it", `${INLINE_CI} It will be removed.`],
  ])("reports %s", (_, line) => {
    expect(triage(`${accepted}${line}\n`).unlisted).toEqual([line]);
  });

  it("reports every line of a warning, without the colors", () => {
    expect(triage(`${accepted}${ESC}[33mfirst${ESC}[39m\n  second\n`).unlisted).toEqual([
      "first",
      "second",
    ]);
  });

  it("reports the entries the build no longer prints", () => {
    expect(triage(`${INLINE_CI}\n`).unused).toEqual(["vite-tsconfig-paths"]);
    expect(triage("").unused).toEqual(["vite-tsconfig-paths", "inlineDynamicImports"]);
  });
});
