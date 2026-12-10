// Rules of the package-download hook (#151). bunx and npx run a package from node_modules when it
// is there and otherwise download it from the registry, skipping bun.lock and the release-age wait
// in bunfig.toml; with a version in the spec, bunx skips the local package
// (https://bun.com/docs/pm/bunx, https://docs.npmjs.com/cli/v11/commands/npm-exec). The hook allows
// a call only when every package it names is installed, and blocks anything it cannot read.

// Shell operators start a new segment, so a call after `&&` or in `$(...)` is read like one at the
// start of the command. Quotes are dropped, not breaks: `"bun" x` and `& "C:/.../bun.exe" x` are
// still a launcher and its subcommand, and a call inside `sh -c '...'` is found by the token scan.
const SEGMENT_BREAK = /[;&|()\r\n`{}]/;
const QUOTE = /['"]/g;

type Launcher = "bun" | "npm";

const BUN_VALUE_FLAGS = new Set([
  "-p",
  "--package",
  "--cwd",
  "--env-file",
  "--minimum-release-age",
]);
const BUN_BOOLEAN_FLAGS = new Set([
  "--bun",
  "--no-install",
  "--silent",
  "--verbose",
  "--trust",
  "--use-system-ca",
  "--use-openssl-ca",
  "--use-bundled-ca",
]);
const NPM_VALUE_FLAGS = new Set(["-p", "--package", "-c", "--call", "-w", "--workspace"]);
const NPM_BOOLEAN_FLAGS = new Set([
  "-y",
  "--yes",
  "--no",
  "--no-install",
  "--ws",
  "--workspaces",
  "--include-workspace-root",
]);
const PACKAGE_FLAGS = new Set(["-p", "--package"]);

const PLAIN_NAME = /^(@[a-z0-9~][\w.~-]*\/)?[a-z0-9~][\w.~-]*$/i;
const WITH_VERSION = /^(@[^/@]+\/)?[^@]+@.+$/;

const program = (token: string) => token.replace(/^.*[\\/]/, "").toLowerCase();

// Returns the launcher a segment calls and the index of its first argument.
function findLauncher(tokens: string[]): { launcher: Launcher; start: number } | undefined {
  for (const [i, token] of tokens.entries()) {
    const name = program(token);
    const next = tokens[i + 1];
    if (/^bunx(\.exe|\.cmd|\.ps1)?$/.test(name)) return { launcher: "bun", start: i + 1 };
    if (/^bun(\.exe)?$/.test(name) && next === "x") return { launcher: "bun", start: i + 2 };
    if (/^npx(\.cmd|\.exe|\.ps1)?$/.test(name)) return { launcher: "npm", start: i + 1 };
    if (/^npm(\.cmd|\.exe|\.ps1)?$/.test(name) && (next === "exec" || next === "x"))
      return { launcher: "npm", start: i + 2 };
  }
  return undefined;
}

// Reads the flags before the package and returns the package specs the call would run, or the
// reason it cannot tell.
function packageSpecs(launcher: Launcher, args: string[]): string[] | { unreadable: string } {
  const valueFlags = launcher === "bun" ? BUN_VALUE_FLAGS : NPM_VALUE_FLAGS;
  const booleanFlags = launcher === "bun" ? BUN_BOOLEAN_FLAGS : NPM_BOOLEAN_FLAGS;
  const packages: string[] = [];
  let calls = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === undefined) break;
    if (arg === "--" && launcher === "npm") {
      const positional = args[i + 1];
      return packages.length > 0 || positional === undefined ? packages : [positional];
    }
    if (!arg.startsWith("-")) return packages.length > 0 ? packages : [arg];
    const equals = arg.indexOf("=");
    const flag = equals === -1 ? arg : arg.slice(0, equals);
    const inlineValue = equals === -1 ? undefined : arg.slice(equals + 1);
    if (booleanFlags.has(flag) && inlineValue === undefined) continue;
    if (!valueFlags.has(flag)) return { unreadable: `unknown flag ${flag}` };
    const value = inlineValue ?? args[++i];
    if (flag === "-c" || flag === "--call") calls = true;
    if (PACKAGE_FLAGS.has(flag)) {
      if (value === undefined) return { unreadable: `${flag} without a package` };
      packages.push(value);
    }
  }
  // npm exec -c runs a command string with the local bins; a call inside it is its own segment.
  if (packages.length > 0 || calls) return packages;
  return { unreadable: "no package named" };
}

function specRisk(spec: string, isInstalled: (name: string) => boolean): string | undefined {
  if (WITH_VERSION.test(spec)) return `${spec}: a version or tag skips the installed package`;
  if (!PLAIN_NAME.test(spec)) return `${spec}: not a plain package name`;
  if (!isInstalled(spec)) return `${spec}: not installed in node_modules`;
  return undefined;
}

// Lists, for every bunx, bun x, npx, npm exec or npm x call in the command, why it could download
// a package; an empty list means every call runs an installed package.
export function downloadRisks(command: string, isInstalled: (name: string) => boolean): string[] {
  const risks: string[] = [];
  for (const segment of command.split(SEGMENT_BREAK)) {
    const tokens = segment.replace(QUOTE, " ").split(/\s+/).filter(Boolean);
    const found = findLauncher(tokens);
    if (!found) continue;
    const specs = packageSpecs(found.launcher, tokens.slice(found.start));
    if ("unreadable" in specs) {
      risks.push(`${tokens.join(" ")}: cannot tell what it runs (${specs.unreadable})`);
      continue;
    }
    for (const spec of specs) {
      const risk = specRisk(spec, isInstalled);
      if (risk) risks.push(risk);
    }
  }
  return risks;
}
