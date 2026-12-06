import { defineConfig } from "@playwright/test";

/**
 * Task H end-to-end checks.
 *
 * Default target is the production deployment. Point it at a preview or the
 * local static preview with PLAYWRIGHT_BASE_URL, e.g.
 *   PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 pnpm test:e2e
 */
export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : [["list"]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "https://al-muhandis.vercel.app",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
