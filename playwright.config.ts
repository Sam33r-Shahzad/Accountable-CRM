import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  use: {
    channel: "chrome",
    viewport: { width: 1280, height: 800 },
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "app", testIgnore: "speed.spec.ts" },
    { name: "speed", testMatch: "speed.spec.ts" },
  ],
});
