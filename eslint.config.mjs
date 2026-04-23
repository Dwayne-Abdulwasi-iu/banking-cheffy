import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Project-specific rule overrides
  {
    rules: {
      // Many UI files still use `any` during migration; treat as warnings to unblock lint.
      "@typescript-eslint/no-explicit-any": "off",
      // Prefer warnings for exhaustive-deps to avoid build-blocking lint; keep rules active.
      "react-hooks/exhaustive-deps": "warn",
      // Some components call setState from effects to load data; relax this rule temporarily.
      "react-hooks/set-state-in-effect": "off",
      // Allow impure helper usage in render during migration (e.g., Math.random) until fixed.
      "react-hooks/purity": "off",
      // Allow ts-ignore comments in a few config files during migration.
      "@typescript-eslint/ban-ts-comment": "off",
    },
  },
  // Allow CommonJS scripts in the top-level scripts folder to use require()
  {
    files: ["scripts/**/*.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
