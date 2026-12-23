// CI gate for #190: `bun scripts/compatibility-date/check.ts <built wrangler.json>` fails when the
// build (.output/server/wrangler.json) asks for a compatibility date other than the one fixed in
// the repository's wrangler.jsonc. With no date there, Nitro asks for the current one.
import { readFileSync } from "node:fs";
import ts from "typescript";

const builtPath = process.argv[2];
if (!builtPath) {
  throw new Error("Usage: bun scripts/compatibility-date/check.ts <built wrangler.json>");
}

function readDate(path: string): unknown {
  const { config, error } = ts.parseConfigFileTextToJson(path, readFileSync(path, "utf8"));
  if (error) {
    throw new Error(
      `Cannot parse ${path}: ${ts.flattenDiagnosticMessageText(error.messageText, "\n")}`,
    );
  }
  return config.compatibility_date;
}

const fixed = readDate("wrangler.jsonc");
if (!fixed) throw new Error("wrangler.jsonc sets no compatibility_date.");

const built = readDate(builtPath);
if (built !== fixed) {
  console.error(`${builtPath} has compatibility_date ${built}, but wrangler.jsonc fixes ${fixed}.`);
  process.exit(1);
}
console.log(`${builtPath} has the compatibility date wrangler.jsonc fixes, ${fixed}.`);
