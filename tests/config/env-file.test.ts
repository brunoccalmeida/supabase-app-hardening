// O-3: the builder committed .env. Vite and the Supabase CLI both read it, so a secret key added
// to it would be committed; local values belong in .env.local (README, "Run locally").
import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repoRoot = path.resolve(__dirname, "../..");

describe(".env in Git (O-3)", () => {
  it("is not tracked", () => {
    expect(
      execFileSync("git", ["ls-files", "--", ".env"], { cwd: repoRoot, encoding: "utf8" }),
    ).toBe("");
  });

  it("is ignored, so it cannot be added by accident", () => {
    const result = spawnSync("git", ["check-ignore", "--no-index", "--quiet", ".env"], {
      cwd: repoRoot,
    });
    if (result.error) throw result.error;
    expect(result.status).toBe(0);
  });
});
