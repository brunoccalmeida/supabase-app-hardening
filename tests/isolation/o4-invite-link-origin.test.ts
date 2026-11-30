// O-4 (docs/AUDIT_REPORT.md): inviteTrainer took the invite link's origin from the caller's
// `redirectTo`, and only the Auth redirect allowlist kept a foreign one out of the e-mail. The
// link now comes from the app's own origin (APP_URL), whatever the caller sends.
//
// The evidence is the e-mail Auth actually sent, read from the local stack's Mailpit, not the
// server function's reply. It depends on supabase/config.jsonc: the local allowlist holds
// `${APP_URL}/set-password`, so Auth keeps the link the app builds instead of falling back to the
// Site URL.
import { afterAll, beforeAll, expect, test } from "vitest";
import { studioA } from "../../scripts/seed/data";
import { observer, signedIn } from "./clients";
import { TEST_DOMAIN } from "./public-booking";
import { callServerFn, resultOf } from "./server-fn";

const MAILPIT = "http://127.0.0.1:54324";
const invitee = `o4.invitee@${TEST_DOMAIN}`;

function appUrl(): string {
  const value = process.env["APP_URL"];
  if (!value) throw new Error('Missing APP_URL (README, "Run locally").');
  return new URL(value).origin;
}

type MailpitSummary = { ID: string };

async function mailpit(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(`${MAILPIT}${path}`, init);
  if (!res.ok) throw new Error(`Mailpit answered ${res.status} for ${path}`);
  return res;
}

async function messagesTo(email: string): Promise<MailpitSummary[]> {
  const query = encodeURIComponent(`to:"${email}"`);
  const body = (await (await mailpit(`/api/v1/search?query=${query}`)).json()) as {
    messages: MailpitSummary[];
  };
  return body.messages;
}

async function removeFixtures() {
  const { data, error } = await observer.auth.admin.listUsers({ perPage: 1000 });
  expect(error).toBeNull();
  for (const user of data.users.filter((u) => u.email === invitee)) {
    const removed = await observer.auth.admin.deleteUser(user.id);
    expect(removed.error).toBeNull();
  }
  const invitations = await observer.from("studio_invitations").delete().eq("email", invitee);
  expect(invitations.error).toBeNull();
  const ids = (await messagesTo(invitee)).map((m) => m.ID);
  if (ids.length > 0) {
    await mailpit("/api/v1/messages", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ IDs: ids }),
    });
  }
}

beforeAll(removeFixtures);
afterAll(removeFixtures);

test("an invite's link goes to the app's own origin, not to the caller's redirectTo", async () => {
  const { data } = await (await signedIn(studioA.owner)).auth.getSession();
  if (!data.session) throw new Error(`${studioA.owner.email} has no session after signing in`);

  const reply = resultOf(
    await callServerFn(
      "team.functions.ts",
      "inviteTrainer",
      "POST",
      { email: invitee, name: "Invitee", redirectTo: "https://attacker.example" },
      { Authorization: `Bearer ${data.session.access_token}` },
    ),
  );
  expect(reply).toEqual({ ok: true });

  const [message, ...more] = await messagesTo(invitee);
  expect(more).toEqual([]);
  if (!message) throw new Error(`Auth sent no e-mail to ${invitee}`);
  const { HTML } = (await (await mailpit(`/api/v1/message/${message.ID}`)).json()) as {
    HTML: string;
  };
  const href = HTML.match(/href="([^"]*\/auth\/v1\/verify[^"]*)"/)?.[1];
  if (!href) throw new Error("the invite e-mail has no verify link");
  const link = new URL(href.replaceAll("&amp;", "&"));
  expect(link.searchParams.get("redirect_to")).toBe(`${appUrl()}/set-password`);
});
