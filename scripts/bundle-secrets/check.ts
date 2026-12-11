// CI gate for #139: `bun scripts/bundle-secrets/check.ts <dir>` fails when a file under <dir>, the
// client assets of a production build (.output/public), holds a Supabase secret or service_role key.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findSecrets } from "./scan";

const dir = process.argv[2];
if (!dir) throw new Error("Usage: bun scripts/bundle-secrets/check.ts <client assets dir>");

const files = readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));
// An empty or wrong directory would pass with nothing scanned.
if (files.length === 0) throw new Error(`No files under ${dir}; run the build first.`);

const leaks = files.flatMap((file) =>
  findSecrets(readFileSync(file, "latin1")).map((label) => `  ${file}: ${label}`),
);
if (leaks.length > 0) {
  console.error(
    `The client assets hold keys that must stay on the server; whoever loads the page can read them:\n` +
      leaks.join("\n"),
  );
  process.exit(1);
}
console.log(`No secret or service_role key in the ${files.length} files under ${dir}.`);
