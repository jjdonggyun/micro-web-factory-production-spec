import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3102",
    trace: "on-first-retry",
  },
  webServer: {
    command: "pnpm --dir apps/site-todays-color exec next dev --hostname 127.0.0.1 --port 3102",
    url: "http://127.0.0.1:3102",
    env: {
      NEXT_PUBLIC_SITE_KEY: "site_pk_12345678901234567890",
      NEXT_PUBLIC_CONTROL_API_URL: "http://127.0.0.1:3999",
      NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3102",
    },
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
