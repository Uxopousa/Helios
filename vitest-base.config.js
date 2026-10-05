import { fileURLToPath } from "url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      environment: fileURLToPath(
        new URL("./src/environments/environment.ts", import.meta.url),
      ),
      app: fileURLToPath(new URL("./src/app", import.meta.url)),
      apis: fileURLToPath(new URL("./src/apis", import.meta.url)),
      libs: fileURLToPath(new URL("./src/libs", import.meta.url)),
    },
  },
  test: {
    isolate: true,
  },
});
