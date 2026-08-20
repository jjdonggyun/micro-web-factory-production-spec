import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const localEnvPath = resolve(process.cwd(), ".env.local");
if (existsSync(localEnvPath)) {
  process.loadEnvFile(localEnvPath);
}

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3001",
    trace: "on-first-retry",
  },
  webServer: [
    {
      command: "pnpm --dir apps/control exec next dev --hostname localhost --port 3000",
      url: "http://localhost:3000/api/health/live",
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: "pnpm --dir apps/site-todays-color exec next dev --hostname localhost --port 3001",
      url: "http://localhost:3001/api/health/live",
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
