import { defineConfig } from "@playwright/test";
const baseURL = process.env.VERGE_TEST_URL || "http://127.0.0.1:8791";
if (
  !["http://127.0.0.1:8791", "https://verge-event.wakabo.workers.dev"].includes(
    baseURL,
  )
)
  throw Error("Unexpected test target");
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  use: { baseURL },
  timeout: 120000,
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: process.env.VERGE_TEST_URL
    ? undefined
    : {
        command: "npx wrangler dev --local --port 8791",
        url: baseURL,
        reuseExistingServer: true,
      },
});
