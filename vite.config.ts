import react from '@vitejs/plugin-react';
import path from 'node:path';
import electron from 'vite-plugin-electron/simple';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { homepage } from './package.json';

// Swaps in React's profiling build, so <Profiler> timings also exist in a production bundle.
const profiling = process.env.GRAAL_PERF_BUILD === '1';

/**
 * Only code that ships with the app may run in its windows, which hold a login and can reach the
 * disk. Images may come from the web for custom CSS. Not in development, where Vite injects inline
 * scripts.
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "object-src 'none'",
].join('; ');

const contentSecurityPolicy = (): Plugin => ({
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
      injectTo: 'head-prepend',
    },
  ],
});

export default defineConfig(({ mode }) => ({
  base: './',
  define: { __PROJECT_URL__: JSON.stringify(homepage) },
  resolve: {
    alias: profiling ? [{ find: /^react-dom$/, replacement: 'react-dom/profiling' }] : [],
  },
  plugins: [
    react(),
    contentSecurityPolicy(),
    // Vitest runs the modules directly and must not start Electron.
    mode !== 'test' &&
      electron({
        main: {
          entry: 'electron/main.ts',
          vite: {
            build: {
              // Loaded from node_modules at run time: native code, or code that inspects its files.
              rollupOptions: { external: ['@parcel/watcher', 'electron-updater'] },
            },
          },
        },
        preload: { input: path.join(import.meta.dirname, 'electron/preload.ts') },
      }),
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    // Some tests wait for real file watchers and child processes, which are slow on a busy machine.
    testTimeout: 20_000,
  },
}));
