// PreToolUse hook (#151) on Bash and PowerShell, set in .claude/settings.json. Reads the tool call on
// stdin and exits 2 when a bunx, bun x, npx or npm exec call could download a package; exit 2
// blocks the call and stderr is the reason Claude sees (https://code.claude.com/docs/en/hooks.md).
// Any other failure also blocks, by "onFailure". It looks in node_modules of the directory the
// command starts in, the `cwd` of the hook input; a `cd` inside the command is not followed.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { downloadRisks } from "./rules";

async function stdinText(): Promise<string> {
  let text = "";
  for await (const chunk of process.stdin) text += chunk;
  return text;
}

const input = JSON.parse(await stdinText());
const command = input?.tool_input?.command;
const cwd = input?.cwd;
if (typeof command !== "string")
  throw new Error(`No tool_input.command in the ${input?.tool_name} call`);
if (typeof cwd !== "string") throw new Error(`No cwd in the ${input?.tool_name} call`);

const modules = join(cwd, "node_modules");
const binDir = join(modules, ".bin");
// On Windows, Bun writes each bin as <name>.exe and <name>.bunx.
const bins = new Set(
  existsSync(binDir)
    ? readdirSync(binDir).map((file) => file.replace(/\.(exe|cmd|ps1|bunx)$/i, "").toLowerCase())
    : [],
);
const isInstalled = (name: string) =>
  bins.has(name.toLowerCase()) || existsSync(join(modules, name, "package.json"));

const risks = downloadRisks(command, isInstalled);
if (risks.length > 0) {
  console.error(
    `Blocked by the package-download hook (#151): this call could download a package outside ` +
      `bun.lock:\n` +
      risks.map((risk) => `  ${risk}`).join("\n") +
      `\nAdd the tool with \`bun add -d <package>\` (bun.lock and the 24-hour release-age wait ` +
      `apply, and the PR diff shows it), then run it with \`bun x --no-install <bin>\`.`,
  );
  process.exit(2);
}
