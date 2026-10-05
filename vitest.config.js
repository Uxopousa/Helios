import angular from "@analogjs/vite-plugin-angular";
import { fileURLToPath } from "url";
import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: {
    mainFields: ["module"],
    alias: {
      environment: fileURLToPath(
        new URL("./src/environments/environment.ts", import.meta.url),
      ),
    },
  },
  plugins: [angular()],
  test: {
    environment: "jsdom",
    testMatch: ["<rootDir>/src/**/?(*.)+(spec|test).[jt]s?(x)"],
    include: ["src/**/*.spec.ts"],
    exclude: ["dist/", "node_modules/"],
    reporters: ["default"],
    setupFiles: ["test/setup-vitest.ts"],
    collectCoverageFrom: [
      "src/**/*.ts",
      "!src/__tests__/**",
      "!src/**/index.ts",
    ],
    coverageReporters: ["text"],
    coverage: {
      provider: "v8",
    },
  },
});
