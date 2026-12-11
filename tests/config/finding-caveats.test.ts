// Guards the missing-caveat class (#108): public text that summarizes a finding must not claim
// more than the report. The report's section is the source of each status and its "Still open"
// items; in the README, the Before / After row is the one place that restates them, and every
// other table row that names the finding repeats "Still open" or links to Before / After. The
// threat model (docs/THREAT_MODEL.md, #123) follows the same rule, and names every finding and
// observation the README names, each linked to its report section.
// A presence check, per row: one finding's "Still open" also satisfies any other finding the
// same row names. Whether a caveat is complete stays with the author and the reviewer
// (.claude/rules/finding-status.md, REVIEW.md).
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repoRoot = path.resolve(__dirname, "../..");
const report = readFileSync(path.join(repoRoot, "docs/AUDIT_REPORT.md"), "utf8");
const readme = readFileSync(path.join(repoRoot, "README.md"), "utf8");

const ID = /\b[FO]-\d+\b/g;
const BEFORE_AFTER_LINK = "(#before--after)";

type Section = { status: string; stillOpen: boolean };

function capture(pattern: RegExp, text: string, where: string): string {
  const value = pattern.exec(text)?.[1];
  if (value === undefined) throw new Error(`${where}: no match for ${pattern}`);
  return value;
}

function reportSections(): Map<string, Section> {
  const lines = report.split("\n");
  const sections = new Map<string, Section>();
  let current: { id: string; text: string[] } | undefined;
  const close = () => {
    if (!current) return;
    // Wrapped prose can split "Still open" across two lines.
    const text = current.text.join("\n").replace(/\s+/g, " ");
    const status = capture(/\*\*Status: ([a-z]+)/, text, `${current.id} section`);
    sections.set(current.id, {
      status,
      stillOpen: text.includes("Still open") || status === "open",
    });
    current = undefined;
  };
  for (const line of lines) {
    const id = /^### (F-\d+):/.exec(line)?.[1] ?? /^- \*\*(O-\d+):/.exec(line)?.[1];
    if (id || /^#{2,3} /.test(line)) close();
    if (id) current = { id, text: [] };
    current?.text.push(line);
  }
  close();
  return sections;
}

function tableRows(markdown: string): string[] {
  return markdown.split("\n").filter((line) => line.startsWith("|") && !/^\|\s*-{3}/.test(line));
}

// The body rows of the first table after a heading.
function firstTable(markdown: string, heading: string): string[] {
  const start = markdown.indexOf(`\n${heading}\n`);
  if (start < 0) throw new Error(`heading not found: ${heading}`);
  const lines = markdown.slice(start).split("\n");
  const first = lines.findIndex((line) => line.startsWith("|"));
  const end = lines.findIndex((line, i) => i > first && !line.startsWith("|"));
  return tableRows(lines.slice(first, end).join("\n")).slice(1);
}

const sections = reportSections();
const beforeAfterRows = firstTable(readme, "## Before / After");
const beforeAfterSet = new Set(beforeAfterRows);
const otherReadmeRows = tableRows(readme).filter((row) => !beforeAfterSet.has(row));

function firstId(row: string): string {
  return capture(/\b([FO]-\d+)\b/, row, "table row");
}

function section(id: string): Section {
  const found = sections.get(id);
  if (!found) throw new Error(`${id} is named in the README but has no section in the report`);
  return found;
}

describe("report sections (the source of each status)", () => {
  it("has every finding and observation", () => {
    expect([...sections.keys()].filter((id) => id.startsWith("F-"))).toHaveLength(10);
    expect([...sections.keys()].filter((id) => id.startsWith("O-"))).toHaveLength(8);
  });
});

describe("README Before / After rows", () => {
  it.each(beforeAfterRows.map((row) => [firstId(row), row]))(
    "%s says 'Still open' exactly when its report section does",
    (id, row) => {
      expect({ id, stillOpen: row.includes("Still open") }).toEqual({
        id,
        stillOpen: section(id).stillOpen,
      });
    },
  );
});

describe("other README table rows", () => {
  const openCases = otherReadmeRows.flatMap((row) =>
    [...new Set(row.match(ID) ?? [])]
      .filter((id) => section(id).stillOpen)
      .map((id) => [id, row] as const),
  );

  it.each(openCases)(
    "naming %s, still open in the report, repeat 'Still open' or link to Before / After",
    (id, row) => {
      expect(row.includes("Still open") || row.includes(BEFORE_AFTER_LINK), row).toBe(true);
    },
  );
});

describe("threat model rows", () => {
  const threatModel = readFileSync(path.join(repoRoot, "docs/THREAT_MODEL.md"), "utf8");
  const rows = tableRows(threatModel);
  const readmeIds = [...new Set(readme.match(ID) ?? [])].sort();

  // GitHub's heading anchor: lower case, punctuation other than hyphens dropped, spaces to hyphens.
  const anchorOf = (id: string): string => {
    if (id.startsWith("O-")) return "observations";
    const heading = capture(new RegExp(`^### (${id}: .*)$`, "m"), report, `${id} heading`);
    return heading
      .toLowerCase()
      .replace(/[^a-z0-9 -]/g, "")
      .replace(/ /g, "-");
  };

  it.each(readmeIds)("name %s, linked to its report section", (id) => {
    expect(rows.some((row) => row.includes(`[${id}](AUDIT_REPORT.md#${anchorOf(id)})`))).toBe(true);
  });

  const links = rows.flatMap((row) =>
    [...row.matchAll(/\[([FO]-\d+)\]\(AUDIT_REPORT\.md#([^)]*)\)/g)].map(
      ([link, id, anchor]) => [link, id ?? "", anchor ?? ""] as const,
    ),
  );

  it.each(links)("link %s to its own report section", (link, id, anchor) => {
    expect(anchor, link).toBe(anchorOf(id));
  });

  const openCases = rows.flatMap((row) =>
    [...new Set(row.match(ID) ?? [])]
      .filter((id) => section(id).stillOpen)
      .map((id) => [id, row] as const),
  );

  it.each(openCases)(
    "naming %s, still open in the report, repeat 'Still open' or link to Before / After",
    (id, row) => {
      expect(row.includes("Still open") || row.includes("(../README.md#before--after)"), row).toBe(
        true,
      );
    },
  );
});

describe("report summary tables", () => {
  const findingIds = [...sections.keys()].filter((id) => id.startsWith("F-")).sort();
  const findingsTable = firstTable(report, "## Findings").map((row) => [firstId(row), row]);
  // One entry per finding link: the link, then the text up to the next finding's link.
  const severityEntries = firstTable(report, "## Executive summary").flatMap((row) =>
    row
      .split(/(?=\[F-\d+\]\()/)
      .filter((entry) => entry.startsWith("[F-"))
      .map((entry) => [firstId(entry), entry]),
  );

  it("each list every finding once", () => {
    expect(findingsTable.map(([id]) => id).sort()).toEqual(findingIds);
    expect(severityEntries.map(([id]) => id).sort()).toEqual(findingIds);
  });

  it.each(findingsTable)("findings table: %s has its section's status", (id, row) => {
    const cellStatus = /\(([a-z]+)[^)]*\)\s*\|\s*$/.exec(row)?.[1];
    expect(cellStatus, row).toBe(section(id).status);
  });

  it.each(severityEntries)("executive summary: %s has its section's status", (id, entry) => {
    const cellStatus = /^\[F-\d+\]\([^)]*\)[^(]*\(([a-z]+)/.exec(entry)?.[1];
    expect(cellStatus, entry).toBe(section(id).status);
  });
});
