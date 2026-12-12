import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    include: ["src/**/*.test.ts"],
    coverage: { provider: "v8", include: ["src/audit/**"], exclude: ["src/audit/**/*.test.ts", "src/audit/types.ts"] },
  },
});
