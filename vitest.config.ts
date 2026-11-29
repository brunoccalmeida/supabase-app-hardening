import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig(({ mode }) => ({
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  test: {
    projects: [
      {
        extends: true,
        plugins: [react()],
        test: {
          name: "unit",
          environment: "jsdom",
          globals: true,
          setupFiles: ["./src/test/setup.ts"],
          include: [
            "src/**/*.{test,spec}.{ts,tsx}",
            "scripts/**/*.test.ts",
            "tests/config/**/*.test.ts",
          ],
        },
      },
      {
        extends: true,
        test: {
          name: "isolation",
          environment: "node",
          include: ["tests/isolation/**/*.test.ts"],
          // Vitest exposes only VITE_ variables by default; the isolation tests read the
          // local stack's URL and keys from .env.local (https://vitest.dev/guide/features.html).
          env: loadEnv(mode, process.cwd(), ""),
          // The server-function tests call the app over HTTP; this starts its dev server.
          globalSetup: ["./tests/isolation/app-server.ts"],
          // Every file talks to the same local database.
          fileParallelism: false,
        },
      },
    ],
  },
}));
