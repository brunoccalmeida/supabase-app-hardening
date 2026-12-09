// PreToolUse hook of the acceptance-test lock (#120), installed by install.ts next to the managed
// settings. Reads the tool call on stdin and exits 2 when a Bash or PowerShell command names a
// locked file; exit 2 blocks the call and stderr is the reason Claude sees
// (https://code.claude.com/docs/en/hooks.md). Any other failure also blocks, by "onFailure".
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { lockedPathsNamedIn } from "./lock";

async function stdinText(): Promise<string> {
  let text = "";
  for await (const chunk of process.stdin) text += chunk;
  return text;
}

const here = dirname(fileURLToPath(import.meta.url));

const locked: string[] = JSON.parse(readFileSync(join(here, "locked-paths.json"), "utf8"));
const input = JSON.parse(await stdinText());
const command = input?.tool_input?.command;
if (typeof command !== "string")
  throw new Error(`No tool_input.command in the ${input?.tool_name} call`);

const named = lockedPathsNamedIn(command, locked);
if (named.length > 0) {
  console.error(
    `Blocked by the acceptance-test lock (#120): this command names locked files:\n` +
      named.map((path) => `  ${path}`).join("\n") +
      `\nRead them with the Read or Grep tools; only the owner unlocks (AGENTS.md).`,
  );
  process.exit(2);
}
