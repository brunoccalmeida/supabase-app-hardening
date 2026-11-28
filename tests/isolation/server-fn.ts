// Calls the app's TanStack Start server functions over HTTP, as any visitor can, without the
// UI. The request shape is the one documented in docs/AUDIT_REPORT.md, "Calling a server
// function directly": on the dev server the function ID is the base64url of its file and
// export, the body is seroval cross-JSON, and the CSRF middleware wants the app's Origin.
import { fromCrossJSON, toJSONAsync } from "seroval";
import { inject } from "vitest";

const APP = inject("appUrl");

const fnId = (file: string, fn: string) =>
  Buffer.from(
    JSON.stringify({
      file: `/src/lib/${file}?tss-serverfn-split`,
      export: `${fn}_createServerFn_handler`,
    }),
  ).toString("base64url");

export type ServerFnReply = { status: number; text: string };

export async function callServerFn(
  file: string,
  fn: string,
  method: "GET" | "POST",
  data: unknown,
  headers: Record<string, string> = {},
): Promise<ServerFnReply> {
  const payload = JSON.stringify(await toJSONAsync({ data }));
  const query = method === "GET" ? `?payload=${encodeURIComponent(payload)}` : "";
  const res = await fetch(`${APP}/_serverFn/${fnId(file, fn)}${query}`, {
    method,
    body: method === "POST" ? payload : null,
    headers: {
      "x-tsr-serverFn": "true",
      "content-type": "application/json",
      Origin: APP,
      ...headers,
    },
  });
  return { status: res.status, text: await res.text() };
}

// The `result` of a reply that did not throw. A thrown error needs the framework's seroval
// plugin to decode, so it fails here with the raw text, which carries its message.
export function resultOf<T>(reply: ServerFnReply): T {
  if (reply.status !== 200) {
    throw new Error(`server function answered ${reply.status}: ${reply.text.slice(0, 300)}`);
  }
  const decoded = fromCrossJSON(JSON.parse(reply.text), { refs: new Map() }) as { result: T };
  return decoded.result;
}
