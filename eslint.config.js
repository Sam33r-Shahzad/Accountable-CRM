import js from "@eslint/js";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/node_modules/", "**/dist/", "test-report/", "test-results/", "playwright-report/", ".venv/", "course/", "docs/"] },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["frontend/src/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
    languageOptions: { globals: globals.browser },
    rules: {
      // Checkbox renders a native <input>, so a label around it is labelled.
      "jsx-a11y/label-has-associated-control": ["error", { controlComponents: ["Checkbox"], depth: 3 }],
    },
  },
  {
    files: ["scripts/**", ".claude/hooks/**", "e2e/**", "*.config.{js,ts}", "frontend/*.config.ts"],
    languageOptions: { globals: globals.node },
  },
  {
    // Playwright needs a fixture's first argument destructured, even when it uses nothing: `async ({}, use) => ...`.
    files: ["e2e/**"],
    rules: { "no-empty-pattern": "off" },
  },
  {
    rules: { complexity: ["error", 15] },
  },
);
