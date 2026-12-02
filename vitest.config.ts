import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The first test in a file has the staff watch their matches before it can start.
    testTimeout: 30_000,
    // Helpers' scratch copies of the repo live under .claude and are not part of it.
    exclude: ['**/node_modules/**', '**/dist/**', '.claude/**'],
  },
});
