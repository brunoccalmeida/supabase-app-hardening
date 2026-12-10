import { describe, expect, it } from "vitest";
import { downloadRisks } from "./rules";

// Stands in for node_modules: these are the names installed in the project.
const installed = new Set(["supabase", "playwright", "@playwright/test", "vitest"]);
const isInstalled = (name: string) => installed.has(name);
const risks = (command: string) => downloadRisks(command, isInstalled);

describe("downloadRisks blocks a call that could download a package", () => {
  it.each([
    ["bun x with a version", "bun x wrangler@4.173.1 dev", "version or tag"],
    ["bunx with a version", "bunx wrangler@4.173.1 dev", "version or tag"],
    [
      "bun x with a tag, even for an installed package",
      "bun x supabase@latest status",
      "version or tag",
    ],
    [
      "bun x with a scoped package and a version",
      "bun x @playwright/test@1.50.0 --version",
      "version or tag",
    ],
    ["bun x of a package not installed", "bun x wrangler dev", "not installed"],
    [
      "bun x --no-install of a package not installed",
      "bun x --no-install wrangler dev",
      "not installed",
    ],
    ["bun x -p of a package not installed", "bun x -p wrangler wrangler dev", "not installed"],
    [
      "bun x --package= with a version",
      "bun x --package=supabase@2 supabase status",
      "version or tag",
    ],
    ["npx of a package not installed", "npx wrangler dev", "not installed"],
    ["npx --yes with a version", "npx --yes wrangler@4 dev", "version or tag"],
    ["npm exec of a package not installed", "npm exec -- wrangler dev", "not installed"],
    ["npm x, the alias of npm exec", "npm x wrangler", "not installed"],
    ["a quoted program", '"bun" x wrangler@4 dev', "version or tag"],
    ["a quoted subcommand", "npm 'exec' wrangler", "not installed"],
    [
      "a quoted path called with & in PowerShell",
      '& "C:/Program Files/bun/bun.exe" x wrangler@4 dev',
      "version or tag",
    ],
    ["npx.ps1", "npx.ps1 wrangler", "not installed"],
    ["npm.ps1 exec", "npm.ps1 exec wrangler", "not installed"],
    [
      "npm exec --package of a package not installed",
      "npm exec --package=wrangler -- wrangler",
      "not installed",
    ],
    ["npx of a git spec", "npx github:someone/tool", "not a plain package name"],
    ["npx of a tarball URL", "npx https://example.com/tool.tgz", "not a plain package name"],
    ["bun x of a variable", "bun x $TOOL", "not a plain package name"],
    ["a call after cd and &&", "cd web && bun x wrangler@4 dev", "version or tag"],
    ["a call inside sh -c", "sh -c 'npx wrangler dev'", "not installed"],
    ["a call after a pipe", "echo y | npx wrangler", "not installed"],
    ["a call in PowerShell after ;", "Set-Location web; bunx wrangler dev", "not installed"],
    ["bun.exe x", "C:/tools/bun.exe x wrangler dev", "not installed"],
    ["a launcher with no package", "bun x", "no package named"],
    [
      "a flag the hook does not know",
      "bun x --registry https://example.com supabase",
      "unknown flag --registry",
    ],
  ])("%s", (_, command, reason) => {
    expect(risks(command)).toEqual([expect.stringContaining(reason)]);
  });

  it("names the package and the version as the reason", () => {
    expect(risks("bun x supabase@latest status")).toEqual([
      "supabase@latest: a version or tag skips the installed package",
    ]);
  });

  it("names a package that is not installed as the reason", () => {
    expect(risks("npx wrangler dev")).toEqual(["wrangler: not installed in node_modules"]);
  });
});

describe("downloadRisks allows a call that runs an installed package", () => {
  it.each([
    ["bun x --no-install of an installed package", "bun x --no-install supabase status"],
    ["bun x of an installed package, as the README uses it", "bun x supabase status -o env"],
    ["bunx of an installed bin", "bunx playwright install chromium"],
    ["a version-like argument of the package", "bun x supabase db dump --file x@1.sql"],
    ["bun x --bun of an installed package", "bun x --bun vitest run"],
    ["bun x -p of an installed package", "bun x -p @playwright/test playwright --version"],
    ["npx of an installed package", "npx vitest run"],
    ["npm exec of an installed package", "npm exec -- vitest run"],
    ["a command with no launcher", "bun run test && bun add -d wrangler@4.173.1"],
    ["a word that only contains a launcher name", "git log --grep=bunxyz && ls npx-cache"],
  ])("%s", (_, command) => {
    expect(risks(command)).toEqual([]);
  });
});
