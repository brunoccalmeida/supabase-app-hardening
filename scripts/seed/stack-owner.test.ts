import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkStackOwner, readProjectId, sanitizeProjectId } from "./stack-owner";

const kong = (project: string, hostPort: string) => ({
  Name: `/supabase_kong_${project}`,
  Config: { Labels: { "com.supabase.cli.project": project } },
  NetworkSettings: {
    Ports: {
      "8000/tcp": [
        { HostIp: "0.0.0.0", HostPort: hostPort },
        { HostIp: "::", HostPort: hostPort },
      ],
    },
  },
});

describe("sanitizeProjectId", () => {
  it("replaces invalid runs with _, strips leading _.- and caps at 40 characters", () => {
    expect(sanitizeProjectId("supabase-app-hardening")).toBe("supabase-app-hardening");
    expect(sanitizeProjectId("my app/2")).toBe("my_app_2");
    expect(sanitizeProjectId("..-_name")).toBe("name");
    expect(sanitizeProjectId("x".repeat(45))).toBe("x".repeat(40));
  });
});

describe("readProjectId", () => {
  it("reads project_id from this repository's supabase/config.jsonc", () => {
    expect(readProjectId(readFileSync("supabase/config.jsonc", "utf8"))).toBe(
      "supabase-app-hardening",
    );
  });

  it("refuses a config without project_id", () => {
    expect(() => readProjectId('{ // no id\n "api": {} }')).toThrow(/project_id/);
  });

  it("refuses a config that does not parse, even with a project_id", () => {
    expect(() => readProjectId('{ "project_id": "supabase-app-hardening" ')).toThrow(/project_id/);
  });
});

describe("checkStackOwner", () => {
  it("accepts the stack of this project on the port", () => {
    expect(() =>
      checkStackOwner([kong("supabase-app-hardening", "54321")], "54321", "supabase-app-hardening"),
    ).not.toThrow();
  });

  it("refuses another project's stack on the port, naming it", () => {
    expect(() =>
      checkStackOwner([kong("other-app", "54321")], "54321", "supabase-app-hardening"),
    ).toThrow(/port 54321 belongs to Supabase project "other-app", not "supabase-app-hardening"/);
  });

  it("refuses when no container publishes the port", () => {
    expect(() =>
      checkStackOwner([kong("supabase-app-hardening", "55321")], "54321", "supabase-app-hardening"),
    ).toThrow(/No running Docker container publishes port 54321/);
  });

  it("refuses a container on the port that no supabase start created", () => {
    const stranger = { ...kong("x", "54321"), Config: { Labels: {} } };
    expect(() => checkStackOwner([stranger], "54321", "supabase-app-hardening")).toThrow(
      /port 54321 belongs to Supabase project "\(none\)"/,
    );
  });
});
