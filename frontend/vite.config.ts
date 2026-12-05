import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// The ports are set in scripts/dev.mjs.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": `${import.meta.dirname}/src` } },
  test: {
    coverage: {
      provider: "v8",
      // The logic. The screens (.tsx) are covered by the browser tests in e2e/.
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts"],
      reportsDirectory: "../test-report/frontend-coverage",
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
});
