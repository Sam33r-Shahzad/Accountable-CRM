import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const BROWSER_SETTINGS = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY"];

// The ports are set in scripts/dev.mjs.
export default defineConfig(({ command }) => {
  // A build without them would make a page that can't sign in, so it stops instead.
  const missing = BROWSER_SETTINGS.filter((setting) => !process.env[setting]);
  if (command === "build" && missing.length) throw new Error(`The build needs ${missing.join(" and ")}, from .env or the environment.`);
  return {
    plugins: [react(), tailwindcss()],
    // Only these two settings reach the browser, by name. A SUPABASE_ prefix would also send any secret added later.
    define: {
      __SUPABASE_URL__: JSON.stringify(process.env.SUPABASE_URL ?? ""),
      __SUPABASE_PUBLISHABLE_KEY__: JSON.stringify(process.env.SUPABASE_PUBLISHABLE_KEY ?? ""),
    },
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
  };
});
