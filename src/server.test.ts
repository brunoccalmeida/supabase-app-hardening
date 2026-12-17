// The error page under the Content-Security-Policy (F-10): its stylesheet needs the nonce of the
// response's own header, on each of the three paths that return it. The rendered pages are in
// tests/e2e/f10-security-headers.spec.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import server from "./server";
import { startInstance } from "./start";

const handler = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("@tanstack/react-start/server-entry", () => ({ default: handler }));

const request = () => new Request("http://localhost:8080/auth");

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function headerNonce(response: Response): string | undefined {
  return response.headers.get("content-security-policy")?.match(/'nonce-([^']+)'/)?.[1];
}

describe("the error page carries its response's nonce and no inline handler", () => {
  it.each([
    ["the app throws", () => handler.fetch.mockRejectedValue(new Error("boom"))],
    [
      "h3 swallows the error",
      () =>
        handler.fetch.mockResolvedValue(
          Response.json({ unhandled: true, message: "HTTPError" }, { status: 500 }),
        ),
    ],
  ])("when %s", async (_, fail) => {
    fail();
    const response = await server.fetch(request());
    const html = await response.text();
    expect(response.status).toBe(500);
    expect(headerNonce(response)).toBeTruthy();
    expect(html).toContain(`<style nonce="${headerNonce(response)}">`);
    expect(html).not.toMatch(/\son[a-z]+=/);
  });

  it("when a middleware of src/start.ts catches the error", async () => {
    const { requestMiddleware } = await startInstance.getOptions();
    const { server: handle } = requestMiddleware![0]!.options as unknown as {
      server: (ctx: object) => Promise<Response>;
    };
    const response = await handle({
      next: () => Promise.reject(new Error("boom")),
      context: { cspNonce: "the-nonce" },
    });
    expect(await response.text()).toContain('<style nonce="the-nonce">');
  });
});

it("still answers when the Supabase URL is malformed, so its client can name the problem", async () => {
  vi.stubEnv("VITE_SUPABASE_URL", "abc.supabase.co");
  handler.fetch.mockResolvedValue(new Response("page"));
  const response = await server.fetch(request());
  expect(await response.text()).toBe("page");
  expect(response.headers.get("content-security-policy")).toContain("connect-src 'self';");
});
