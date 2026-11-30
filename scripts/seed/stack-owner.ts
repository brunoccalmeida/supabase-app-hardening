// Refuses a local stack that another Supabase project started on this project's ports (#85).
// `supabase start` (CLI 3.4.0) labels every container it creates with the sanitized project_id
// (CLI_PROJECT_LABEL in apps/cli/src/command-internal/docker-ids.ts, tag v3.4.0); `docker
// inspect` shows each container's labels and host port bindings
// (https://docs.docker.com/reference/cli/docker/inspect/).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import ts from "typescript";

const PROJECT_LABEL = "com.supabase.cli.project";
const CONFIG_PATH = "supabase/config.jsonc";

type InspectedContainer = {
  Name: string;
  Config: { Labels: Record<string, string> | null };
  NetworkSettings: { Ports: Record<string, { HostIp: string; HostPort: string }[] | null> | null };
};

// Same rule as sanitizeProjectId in apps/cli/src/shared/config/project-id.ts (CLI 3.4.0), so the
// value matches the label that `supabase start` wrote.
export function sanitizeProjectId(src: string): string {
  return src
    .replaceAll(/[^a-zA-Z0-9_.-]+/g, "_")
    .replace(/^[_.-]+/, "")
    .slice(0, 40);
}

// Parsed the way tests/config/hosted-settings.test.ts reads the same file (comments, trailing commas).
export function readProjectId(configText: string): string {
  const { config, error } = ts.parseConfigFileTextToJson(CONFIG_PATH, configText) as {
    config?: { project_id?: unknown };
    error?: unknown;
  };
  if (error || typeof config?.project_id !== "string" || config.project_id === "") {
    throw new Error(`${CONFIG_PATH} has no readable top-level "project_id".`);
  }
  return sanitizeProjectId(config.project_id);
}

export function checkStackOwner(
  containers: InspectedContainer[],
  port: string,
  projectId: string,
): void {
  const onPort = containers.filter((c) =>
    Object.values(c.NetworkSettings.Ports ?? {}).some((bindings) =>
      (bindings ?? []).some((b) => b.HostPort === port),
    ),
  );
  if (onPort.length === 0) {
    throw new Error(
      `No running Docker container publishes port ${port}. Start this project's stack with \`bun run db:start\`.`,
    );
  }
  for (const c of onPort) {
    const owner = c.Config.Labels?.[PROJECT_LABEL] ?? "(none)";
    if (owner !== projectId) {
      throw new Error(
        `The local stack on port ${port} belongs to Supabase project "${owner}", not "${projectId}" (${CONFIG_PATH}); container ${c.Name.replace(/^\//, "")}. Stop it (\`supabase stop --project-id ${owner}\`) and run \`bun run db:start\` here.`,
      );
    }
  }
}

function docker(args: string[]): string {
  try {
    return execFileSync("docker", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch (error) {
    throw new Error(`\`docker ${args.join(" ")}\` failed, so the local stack's owner is unknown.`, {
      cause: error,
    });
  }
}

// Call before any write to the stack that `url` points to.
export function assertLocalStackIsThisProject(url: string): void {
  const port = new URL(url).port;
  if (port === "") {
    throw new Error(
      `SUPABASE_URL has no explicit port, so the local stack's owner is unknown: ${url}`,
    );
  }
  const projectId = readProjectId(readFileSync(CONFIG_PATH, "utf8"));
  const ids = docker(["ps", "-q"]).split(/\s+/).filter(Boolean);
  const containers =
    ids.length === 0 ? [] : (JSON.parse(docker(["inspect", ...ids])) as InspectedContainer[]);
  checkStackOwner(containers, port, projectId);
}
