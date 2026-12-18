import { defineConfig, devices } from "@playwright/test";
import { E2E_ENV, E2E_PORT } from "./e2e/env";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "*.spec.ts",
  workers: 1, // the specs share one database
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${E2E_PORT}`, ...devices["Pixel 7"] },
  webServer: {
    command: `pnpm exec next start -p ${E2E_PORT}`,
    url: `http://localhost:${E2E_PORT}`,
    reuseExistingServer: false,
    env: E2E_ENV,
  },
});
