// Settings of the hosted project that the local stack does not apply. They live in
// supabase/config.jsonc, or in supabase/hosted/ when the local stack must not use them, as the
// declared intent, so this checks what the files declare; the hosted project itself is checked
// when the setting is applied there (#67; custom SMTP in supabase/hosted/: #87).
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { MIN_PASSWORD_LENGTH } from "@/lib/password-policy";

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

  // F-9: the local Auth server does apply this one (tests/isolation/f9-password-policy.test.ts);
  // this keeps the forms asking for the same minimum the server enforces.
  it("declares the password minimum the forms ask for, with no composition rules (F-9)", () => {
    const { minimum_password_length, password_requirements } = readConfig().auth;
    expect({ minimum_password_length, password_requirements }).toEqual({
      minimum_password_length: MIN_PASSWORD_LENGTH,
      password_requirements: "",
    });
  });
});

// O-5: custom SMTP cannot live in config.jsonc, because the local stack would then send through
// it instead of Mailpit. This file is the body of the Management API's PATCH
// /v1/projects/{ref}/config/auth, to be sent as is in #87 with smtp_pass added from the environment.
const hostedAuthPath = path.resolve(__dirname, "../../supabase/hosted/auth-config.json");

describe("hosted Auth settings in supabase/hosted/auth-config.json", () => {
  // The sender domain is the reserved example.com (RFC 2606, section 3) until the client verifies
  // its own domain with Resend, which sends to other recipients only from a verified domain.
  it("sends Auth e-mail through Resend, at most 4 per hour (O-5, F-5)", () => {
    expect(JSON.parse(readFileSync(hostedAuthPath, "utf8"))).toEqual({
      smtp_host: "smtp.resend.com",
      smtp_port: "465",
      smtp_user: "resend",
      smtp_admin_email: "no-reply@auth.example.com",
      smtp_sender_name: "Studio Session Manager",
      // 4 per hour stays under the 100 a day of Resend's Free plan, so an account sending invites
      // or sign-ups to made-up addresses cannot use up the daily quota.
      rate_limit_email_sent: 4,
    });
  });
});
