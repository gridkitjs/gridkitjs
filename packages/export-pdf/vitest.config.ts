import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Files are written, and read back by three programs: a second's work
    // here takes several on a busy CI runner.
    testTimeout: 30_000,
  },
});
