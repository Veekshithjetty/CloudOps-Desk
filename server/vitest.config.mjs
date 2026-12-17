import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/env.js'],
    fileParallelism: false, // all test files share one MongoDB test database
    testTimeout: 30000,
    hookTimeout: 30000,
    coverage: { provider: 'v8', include: ['src/**/*.js'], exclude: ['src/server.js'] },
  },
});
