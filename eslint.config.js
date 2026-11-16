import js from "@eslint/js";
import vitestPlugin from "@vitest/eslint-plugin";
import angulareslint from "angular-eslint";
import eslintConfigPrettier from "eslint-config-prettier";
import { createTypeScriptImportResolver } from "eslint-import-resolver-typescript";
import { importX } from "eslint-plugin-import-x";
import prettierPlugin from "eslint-plugin-prettier";
import promisePlugin from "eslint-plugin-promise";
import unusedImportsPlugin from "eslint-plugin-unused-imports";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  {
    ignores: [
      ".vscode/",
      ".editorconfig",
      ".envrc*",
      ".git/",
      ".gitignore",
      ".gitlab-ci.yml",
      "node_modules/",
      "jspm_packages/",
      "dist/",
      "tsconfig.json",
      "tsconfig.*.json",
      ".prettierrc*",
      "coverage/",
      "src/environments/app-info.generated.ts",
    ],
  },

  {
    files: ["**/*.ts"],
    extends: [
      js.configs.recommended,
      ...tseslint.configs.recommendedTypeChecked,
      ...angulareslint.configs.tsRecommended,
      importX.flatConfigs.recommended,
      importX.flatConfigs.typescript,
      eslintConfigPrettier,
    ],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    processor: angulareslint.processInlineTemplates,
    settings: {
      "import-x/resolver-next": [
        createTypeScriptImportResolver({
          project: "tsconfig.json",
        }),
      ],
    },
    plugins: {
      "prettier": prettierPlugin,
      "promise": promisePlugin,
      "unused-imports": unusedImportsPlugin,
      "vitest": vitestPlugin,
    },
    rules: {
      ...promisePlugin.configs["flat/recommended"].rules,

      "prettier/prettier": "error",
      "arrow-body-style": "off",
      "prefer-arrow-callback": "off",

      "import-x/order": [
        "error",
        {
          "groups": [
            "builtin",
            "external",
            "parent",
            "sibling",
            "internal",
            "index",
            "unknown",
          ],
          "newlines-between": "always",
          "alphabetize": { order: "asc", caseInsensitive: true },
        },
      ],
      "import-x/newline-after-import": ["error", { count: 1 }],
      "import-x/no-self-import": "error",
      "import-x/no-extraneous-dependencies": [
        "error",
        {
          devDependencies: [
            "eslint.config.js",
            "vitest.config.js",
            "vitest-base.config.js",
            "test/**/*.ts",
            "**/*.test.ts",
            "**/*.spec.ts",
          ],
        },
      ],
      "import-x/prefer-default-export": "off",
      "import-x/no-default-export": "error",

      "unused-imports/no-unused-imports": "error",

      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=null]",
          message: "Use undefined instead of null.",
        },
      ],

      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          vars: "all",
          args: "after-used",
          caughtErrors: "all",
          ignoreRestSiblings: false,
          argsIgnorePattern: "^_",
        },
      ],
      "@typescript-eslint/no-deprecated": "warn",
      "@typescript-eslint/member-ordering": "error",

      "class-methods-use-this": ["warn", { ignoreOverrideMethods: true }],
    },
  },

  {
    files: ["**/*.html"],
    extends: [
      ...angulareslint.configs.templateRecommended,
      ...angulareslint.configs.templateAccessibility,
      eslintConfigPrettier,
    ],
  },

  {
    files: ["**/*.spec.*"],
    rules: {
      ...vitestPlugin.configs.recommended.rules,
    },
  },

  {
    files: ["**/*.config.js"],
    extends: [js.configs.recommended, eslintConfigPrettier],
    languageOptions: {
      globals: {
        URL: "readonly",
        console: "readonly",
        module: "writable",
        exports: "writable",
        require: "readonly",
        __dirname: "readonly",
        __filename: "readonly",
      },
    },
    plugins: {
      prettier: prettierPlugin,
    },
    rules: {
      "prettier/prettier": "error",
    },
  },
]);
