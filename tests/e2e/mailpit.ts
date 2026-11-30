// The local stack's Mailpit, where Auth's e-mails land (MAILPIT_URL, required by global-setup.ts).
const origin = () => new URL(process.env["MAILPIT_URL"] as string).origin;

async function mailpit(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(`${origin()}${path}`, init);
  if (!res.ok) throw new Error(`Mailpit answered ${res.status} for ${path}`);
  return res;
}

async function messageIdsTo(email: string): Promise<string[]> {
  const query = encodeURIComponent(`to:"${email}"`);
  const body = (await (await mailpit(`/api/v1/search?query=${query}`)).json()) as {
    messages: { ID: string }[];
  };
  return body.messages.map((m) => m.ID);
}

export async function deleteMessagesTo(email: string): Promise<void> {
  const ids = await messageIdsTo(email);
  if (ids.length === 0) return;
  await mailpit("/api/v1/messages", {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ IDs: ids }),
  });
}

// The Auth verify link of the only e-mail sent to `email`.
export async function onlyVerifyLinkTo(email: string): Promise<string> {
  const ids = await messageIdsTo(email);
  if (ids.length !== 1) throw new Error(`expected one e-mail to ${email}, found ${ids.length}`);
  const { HTML } = (await (await mailpit(`/api/v1/message/${ids[0]}`)).json()) as {
    HTML: string;
  };
  const href = HTML.match(/href="([^"]*\/auth\/v1\/verify[^"]*)"/)?.[1];
  if (!href) throw new Error(`the e-mail to ${email} has no verify link`);
  return href.replaceAll("&amp;", "&");
}
