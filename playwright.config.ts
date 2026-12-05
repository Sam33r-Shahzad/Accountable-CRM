import { defineConfig } from "@playwright/test";

// Each worker starts the app itself, in e2e/app.ts.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  use: {
    channel: "chrome",
    viewport: { width: 1280, height: 800 },
    // Recording a trace of every test nearly doubles the time. To look into a failure, add --trace on.
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "app", testIgnore: "speed.spec.ts" },
    // Run by itself, or it would time how busy the other tests keep the computer.
    { name: "speed", testMatch: "speed.spec.ts" },
  ],
});
