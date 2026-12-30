import { defineConfig } from "@playwright/test";

/**
 * Configures tests of the application's logic, which run without a browser or a running application.
 */
export default defineConfig({
  testDir: ".",
  testMatch: "**/*.test.ts",
  fullyParallel: true,
  outputDir: "test-results/unit",
  reporter: process.env["CI"] === "true" ? "github" : "list",
});
