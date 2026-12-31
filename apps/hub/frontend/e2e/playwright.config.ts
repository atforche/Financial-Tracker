import { defineConfig, devices } from "@playwright/test";

const baseUrl = process.env["E2E_BASE_URL"] ?? "http://localhost:3002";

/**
 * Configures browser tests against a running, production-built launcher and its identity service.
 */
export default defineConfig({
  testDir: ".",
  fullyParallel: false,
  workers: 1,
  reporter: process.env["CI"] === "true" ? "github" : "list",
  retries: process.env["CI"] === "true" ? 1 : 0,
  use: {
    baseURL: baseUrl,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "retain-on-failure",
    ...devices["Desktop Chrome"],
  },
});
