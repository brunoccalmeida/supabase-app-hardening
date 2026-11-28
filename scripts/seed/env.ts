export type SeedEnv = {
  url: string;
  publishableKey: string;
  secretKey: string;
  password: string;
};

const REQUIRED = [
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SEED_USER_PASSWORD",
] as const;

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

// The seed creates users and writes data, so it only ever runs against the local stack.
export function readSeedEnv(env: Record<string, string | undefined>): SeedEnv {
  const missing = REQUIRED.filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(
      `Missing environment variable(s): ${missing.join(", ")}. See "Run locally" in README.md.`,
    );
  }
  const url = env["SUPABASE_URL"] as string;
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    throw new Error(`SUPABASE_URL is not a valid URL: ${url}`);
  }
  if (!LOCAL_HOSTS.has(host)) {
    throw new Error(`SUPABASE_URL must point to the local stack (localhost), got: ${url}`);
  }
  return {
    url,
    publishableKey: env["SUPABASE_PUBLISHABLE_KEY"] as string,
    secretKey: env["SUPABASE_SERVICE_ROLE_KEY"] as string,
    password: env["SEED_USER_PASSWORD"] as string,
  };
}
