// @ts-check
import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import security from "eslint-plugin-security";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: ["**/node_modules/**", "**/dist/**", "**/.next/**", "**/coverage/**", "**/next-env.d.ts", "apps/api/src/generated/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // Never execute strings as code.
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  // Frontend apps and the UI kit run in the browser.
  {
    files: ["apps/{landing,admin,instructor,student}/**/*.{ts,tsx}", "packages/ui/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Rendering raw HTML is an XSS risk; sanitized helpers only (REQ-GLB-SEC-006).
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: "dangerouslySetInnerHTML is banned. Use a reviewed sanitizing component.",
        },
      ],
    },
  },
  // `next dev` reads this package as TypeScript source and cannot turn "./x.js" into "./x.ts".
  {
    files: ["packages/shared/src/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [{ regex: "^\\.{1,2}/.*\\.js$", message: "Import the .ts file; the build rewrites it to .js." }] }],
    },
  },
  // Backend: strict security lint on top of the defaults.
  {
    files: ["apps/api/**/*.ts"],
    languageOptions: { globals: globals.node },
    ...security.configs.recommended,
    rules: {
      ...security.configs.recommended.rules,
      "no-console": ["error", { allow: ["error", "log"] }],
    },
  },
  {
    files: ["*.{js,cjs}", "scripts/**/*.{js,mjs}", "docker/**/*.mjs"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["**/*.cjs"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
);
