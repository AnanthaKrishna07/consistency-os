// @ts-check
import js from "@eslint/js";
import tsPlugin from "@typescript-eslint/eslint-plugin";
import tsParser from "@typescript-eslint/parser";
import globals from "globals";

/** @type {import("eslint").Linter.Config[]} */
const eslintConfig = [
  js.configs.recommended,
  {
    // Apply Node.js and browser globals to all files.
    // Next.js runs server code in Node.js (process, etc.) and
    // client code in the browser (window, document, etc.).
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.browser,
        // React 19 JSX transform — React global not needed but declare for compat
        React: "readonly",
        // Web Worker globals for sw.ts
        WorkerGlobalScope: "readonly",
        ServiceWorkerGlobalScope: "readonly",
      },
    },
  },
  {
    files: ["**/*.ts", "**/*.tsx"],
    plugins: {
      "@typescript-eslint": tsPlugin,
    },
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        project: "./tsconfig.json",
      },
    },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": ["error", { prefer: "type-imports" }],
      "no-console": ["warn", { allow: ["warn", "error", "log"] }],
    },
  },
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "public/**",
      "coverage/**",
      "playwright-report/**",
    ],
  },
];
export default eslintConfig;
