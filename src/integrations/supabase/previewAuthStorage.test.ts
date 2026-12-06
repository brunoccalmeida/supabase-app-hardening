// Threat model row 5.3: the auth session leaves the page by postMessage only on the builder's
// preview hosts, and only to the origins docs/AUDIT_REPORT.md lists ("Checks that held").
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { brokeredPreviewStorage } from "./previewAuthStorage";

const PROJECT = "0b9f6c2e-4d1a-4f3b-9a7e-5c8d2e1f3a4b";
const PREVIEW_HOST = `id-preview--${PROJECT}.lovable.app`;
const DEV_HOST = `id-preview--${PROJECT}.lovableproject-dev.com`;
const SESSION = '{"access_token":"session-token"}';

interface Frame {
  host: string;
  framed: boolean;
  ancestor?: string;
  referrer?: string;
}

const postMessage = vi.fn();

function load({ host, framed, ancestor, referrer = "" }: Frame) {
  vi.stubGlobal("location", {
    hostname: host,
    ancestorOrigins: ancestor === undefined ? undefined : [ancestor],
  });
  vi.spyOn(window, "parent", "get").mockReturnValue(
    framed ? ({ postMessage } as unknown as Window) : window,
  );
  vi.spyOn(document, "referrer", "get").mockReturnValue(referrer);
  return brokeredPreviewStorage();
}

/** Writes the session through the storage and returns the targetOrigin of every post. */
async function postedOrigins(frame: Frame): Promise<string[]> {
  const storage = load(frame);
  expect(storage).toBeDefined();
  const write = storage!.setItem("sb-auth-token", SESSION);
  await vi.runAllTimersAsync();
  await write;
  for (const [message] of postMessage.mock.calls) {
    expect(message).toMatchObject({ value: SESSION });
  }
  return postMessage.mock.calls.map(([, targetOrigin]) => targetOrigin as string);
}

// Node 25+ enables its own Web Storage by default (https://nodejs.org/api/globals.html#localstorage);
// without --localstorage-file, on Node 26 here, it hid jsdom's and localStorage was undefined.
// An in-memory one keeps the test independent of the runner's Node version.
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    key: (index) => [...items.keys()][index] ?? null,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, String(value)),
    removeItem: (key) => void items.delete(key),
    clear: () => items.clear(),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  postMessage.mockClear();
  vi.stubGlobal("localStorage", memoryStorage());
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("brokeredPreviewStorage: hosts that never post the session", () => {
  it.each([
    ["the app's own domain", `${PROJECT}.studio-app.example`],
    [
      "a host that only contains a preview zone",
      `id-preview--${PROJECT}.lovable.app.attacker.example`,
    ],
    ["a host whose name only ends like a preview zone", `${PROJECT}.notlovable.app`],
    ["localhost", "localhost"],
  ])("keeps the session in localStorage on %s, even when framed", (_, host) => {
    expect(load({ host, framed: true, ancestor: "https://lovable.dev" })).toBe(localStorage);
  });

  it("keeps the session in localStorage on a preview host that is not framed", () => {
    expect(load({ host: PREVIEW_HOST, framed: false })).toBe(localStorage);
  });

  it("keeps the session in localStorage on a preview host with a user-named project", () => {
    const storage = load({
      host: "preview--my-studio.lovable.app",
      framed: true,
      ancestor: "https://lovable.dev",
    });
    expect(storage).toBe(localStorage);
  });
});

describe("brokeredPreviewStorage: preview hosts post only to the builder's editor origins", () => {
  const preview = [
    PREVIEW_HOST,
    `${PROJECT}.lovableproject.com`,
    `project--${PROJECT}.gptengineer.run`,
  ];

  it.each(preview)(
    "on %s, posts to the framing editor origin when it is the builder's",
    async (host) => {
      expect(
        await postedOrigins({ host, framed: true, ancestor: "https://app.lovable.dev" }),
      ).toEqual(["https://app.lovable.dev"]);
      postMessage.mockClear();
      expect(
        await postedOrigins({ host, framed: true, ancestor: "https://gptengineer.app" }),
      ).toEqual(["https://gptengineer.app"]);
    },
  );

  it.each([
    ["a third-party origin", "https://attacker.example"],
    ["a lookalike that only starts with the editor's name", "https://lovable.dev.attacker.example"],
    ["the editor's name over http", "http://lovable.dev"],
    ["localhost:3000, which only development hosts accept", "http://localhost:3000"],
  ])("when framed by %s, posts only to https://lovable.dev", async (_, ancestor) => {
    expect(await postedOrigins({ host: PREVIEW_HOST, framed: true, ancestor })).toEqual([
      "https://lovable.dev",
    ]);
  });

  it("falls back to the referrer when the browser has no ancestorOrigins, and still rejects a third party", async () => {
    expect(
      await postedOrigins({
        host: PREVIEW_HOST,
        framed: true,
        referrer: "https://attacker.example/page",
      }),
    ).toEqual(["https://lovable.dev"]);
    postMessage.mockClear();
    expect(
      await postedOrigins({
        host: PREVIEW_HOST,
        framed: true,
        referrer: "https://app.lovable.dev/projects",
      }),
    ).toEqual(["https://app.lovable.dev"]);
  });
});

describe("brokeredPreviewStorage: development hosts also post to http://localhost:3000", () => {
  const dev = [DEV_HOST, `${PROJECT}.gpt-eng.com`];

  it.each(dev)(
    "on %s, posts to the builder's editor or localhost:3000 when it frames the page",
    async (host) => {
      for (const ancestor of [
        "http://localhost:3000",
        "https://app.lovable.dev",
        "https://gptengineer.app",
      ]) {
        postMessage.mockClear();
        expect(await postedOrigins({ host, framed: true, ancestor })).toEqual([ancestor]);
      }
    },
  );

  it.each(dev)(
    "on %s, framed by a third party, posts only to lovable.dev and localhost:3000",
    async (host) => {
      expect(
        await postedOrigins({ host, framed: true, ancestor: "https://attacker.example" }),
      ).toEqual(["https://lovable.dev", "http://localhost:3000"]);
    },
  );

  it("does not accept another localhost port", async () => {
    expect(
      await postedOrigins({ host: DEV_HOST, framed: true, ancestor: "http://localhost:8080" }),
    ).toEqual(["https://lovable.dev", "http://localhost:3000"]);
  });
});
