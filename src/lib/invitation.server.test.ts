// F-5: an invitation goes to whoever has proved they own its address. The isolation suite cannot
// reach an unconfirmed user here, since the local stack refuses them a session ("Email not
// confirmed"), so the guard is checked on its own.
import { describe, expect, it } from "vitest";
import { confirmedEmail, inviteRedirectUrl } from "./invitation.server";

describe("confirmedEmail", () => {
  it("answers the lower-cased e-mail of a user who confirmed it", () => {
    expect(
      confirmedEmail({ email: "Trainer@Example.test", email_confirmed_at: "2026-11-28T00:00:00Z" }),
    ).toBe("trainer@example.test");
  });

  it("answers null while the e-mail is unconfirmed", () => {
    expect(confirmedEmail({ email: "trainer@example.test" })).toBe(null);
  });

  it("answers null for a user without an e-mail", () => {
    expect(confirmedEmail({ email_confirmed_at: "2026-11-28T00:00:00Z" })).toBe(null);
  });
});

// O-4: the invite link comes from the app's own origin, never from the caller.
describe("inviteRedirectUrl", () => {
  it("points at /set-password on the origin of APP_URL", () => {
    expect(inviteRedirectUrl({ APP_URL: "https://app.example.test/some/path" })).toBe(
      "https://app.example.test/set-password",
    );
  });

  it("refuses to run without APP_URL", () => {
    expect(() => inviteRedirectUrl({})).toThrow("Missing environment variable APP_URL");
  });

  it("refuses an APP_URL that is not an http(s) URL", () => {
    expect(() => inviteRedirectUrl({ APP_URL: "javascript:alert(1)" })).toThrow(
      "APP_URL must be an http or https URL",
    );
  });
});
