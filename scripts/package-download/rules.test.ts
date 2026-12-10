import { describe, expect, it } from "vitest";
import { downloadRisks } from "./rules";

// Stands in for node_modules: these are the names installed in the project.
const installed = new Set(["supabase", "playwright", "@playwright/test", "vitest"]);
const isInstalled = (name: string) => installed.has(name);
const risks = (command: string) => downloadRisks(command, isInstalled);

describe("downloadRisks blocks a call that could download a package", () => {
  it.each([
    ["bun x with a version", "bun x wrangler@4.173.1 dev"],
    ["bunx with a version", "bunx wrangler@4.173.1 dev"],
    ["bun x with a tag, even for an installed package", "bun x supabase@latest status"],
    ["bun x with a scoped package and a version", "bun x @playwright/test@1.50.0 --version"],
    ["bun x of a package not installed", "bun x wrangler dev"],
    ["bun x --no-install of a package not installed", "bun x --no-install wrangler dev"],
    ["bun x -p of a package not installed", "bun x -p wrangler wrangler dev"],
    ["bun x --package= with a version", "bun x --package=supabase@2 supabase status"],
    ["npx of a package not installed", "npx wrangler dev"],
    ["npx --yes with a version", "npx --yes wrangler@4 dev"],
    ["npm exec of a package not installed", "npm exec -- wrangler dev"],
    ["npm x, the alias of npm exec", "npm x wrangler"],
    ["npm exec --package of a package not installed", "npm exec --package=wrangler -- wrangler"],
    ["npx of a git spec", "npx github:someone/tool"],
    ["npx of a tarball URL", "npx https://example.com/tool.tgz"],
    ["bun x of a variable", "bun x $TOOL"],
    ["a call after cd and &&", "cd web && bun x wrangler@4 dev"],
    ["a call inside sh -c", "sh -c 'npx wrangler dev'"],
    ["a call after a pipe", "echo y | npx wrangler"],
    ["a call in PowerShell after ;", "Set-Location web; bunx wrangler dev"],
    ["bun.exe x", "C:/tools/bun.exe x wrangler dev"],
    ["a launcher with no package", "bun x"],
    ["a flag the hook does not know", "bun x --registry https://example.com supabase"],
  ])("%s", (_, command) => {
    expect(risks(command)).not.toEqual([]);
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
