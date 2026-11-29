// Settings of the hosted project that the local stack does not apply. They live in
// supabase/config.jsonc as the declared intent, so this checks what the file declares; the
// hosted project itself is checked when the setting is applied there (#67).
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const configPath = path.resolve(__dirname, "../../supabase/config.jsonc");

function readConfig() {
  const { config, error } = ts.parseConfigFileTextToJson(
    configPath,
    readFileSync(configPath, "utf8"),
  );
  if (error) {
    throw new Error(
      `Cannot parse ${configPath}: ${ts.flattenDiagnosticMessageText(error.messageText, "\n")}`,
    );
  }
  return config;
}

describe("hosted project settings in supabase/config.jsonc", () => {
  // F-4: the CLI's config template says an empty list blocks every address; the app reaches the
  // database only through the Data API, which network restrictions do not cover.
  it("blocks direct database connections from every IPv4 and IPv6 address (F-4)", () => {
    expect(readConfig().db.network_restrictions).toEqual({
      enabled: true,
      allowed_cidrs: [],
      allowed_cidrs_v6: [],
    });
  });

  // F-3: the Data API already enforces TLS; this covers direct Postgres and pooler connections.
  it("rejects database connections that do not use SSL (F-3)", () => {
    expect(readConfig().db.ssl_enforcement).toEqual({ enabled: true });
  });
});
