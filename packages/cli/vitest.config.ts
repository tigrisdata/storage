import path from 'node:path';
import { defineConfig, mergeConfig } from 'vitest/config';
import { baseConfig } from '../../vitest.config.base';

export default mergeConfig(
  baseConfig,
  defineConfig({
    resolve: {
      alias: {
        '@auth': path.resolve(__dirname, 'src/auth'),
        '@utils': path.resolve(__dirname, 'src/utils'),
      },
    },
    test: {
      environment: 'node',
      reporters: 'verbose',
      include: ['test/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
      exclude: ['node_modules', 'dist'],
      setupFiles: ['test/setup.ts'],
      fileParallelism: false, // Run test files sequentially to avoid build race conditions
      env: {
        NODE_ENV: 'test',
      },
      // Integration setup/teardown hooks do live-gateway work (bucket
      // create/delete, plus a best-effort sweep of stale buckets), which can
      // exceed 30s under load. Give hooks more headroom so a slow setup doesn't
      // fail the whole suite.
      hookTimeout: 120000,
      // Integration tests drive the CLI end-to-end against a live,
      // eventually-consistent gateway, so a transient network blip (e.g. the
      // org-wide getStats request behind `stat`) can fail an otherwise-correct
      // run. Retry to absorb those flakes; deterministic failures still fail
      // every attempt and are not masked. Mirrors packages/storage.
      retry: 2,
      coverage: {
        provider: 'v8',
        reporter: ['text', 'json', 'html'],
        exclude: ['node_modules/', 'dist/', 'test/'],
      },
    },
  })
);
