import { defineConfig, devices } from "@playwright/test";

const baseUrl = process.env["E2E_BASE_URL"] ?? "http://127.0.0.1:3001";

/**
 * Configures browser tests against a running, production-built application.
 */
export default defineConfig({
  testDir: ".",
  fullyParallel: false,
  reporter: process.env["CI"] === "true" ? "github" : "list",
  retries: process.env["CI"] === "true" ? 1 : 0,
  use: {
    baseURL: baseUrl,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      testIgnore: ["transaction-forms.spec.ts", "mobile-layout.spec.ts"],
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Creates an accounting period, after which the other tests could no longer onboard accounts
      name: "transactions",
      testMatch: "transaction-forms.spec.ts",
      dependencies: ["chromium"],
      use: { ...devices["Desktop Chrome"] },
    },
    {
      // Checks the pages with the records that the other tests leave behind
      name: "mobile",
      testMatch: "mobile-layout.spec.ts",
      dependencies: ["transactions"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
