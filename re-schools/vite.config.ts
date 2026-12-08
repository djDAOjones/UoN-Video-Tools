/**
 * Vite's and Vitest's one configuration for the RE in Schools Video Tool
 * (UVT-12), after Name Graphics': the base path, the port, the two-part build
 * identity, and the test runner's settings.
 */
import { execSync } from 'node:child_process'
import { resolve } from 'node:path'
import { searchForWorkspaceRoot } from 'vite'
import { defineConfig } from 'vitest/config'

import pkg from './package.json' with { type: 'json' }

/** The commit-pinned build trace, `v<version>+<yyyymmdd>.<sha>`: non-secret, safe to show and copy. */
function buildId(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  let sha = 'nogit'
  try {
    sha = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
  } catch {
    // Not a checkout: the build still names its version and day.
  }
  return `v${pkg.version}+${stamp}.${sha}`
}

export default defineConfig({
  base: process.env['BASE_PATH'] ?? '/',
  server: {
    port: Number(process.env['PORT']) || 5175,
    fs: {
      allow: [searchForWorkspaceRoot(import.meta.dirname), resolve(import.meta.dirname, '../shared')],
    },
  },
  define: {
    __APP_VERSION__: JSON.stringify(`v${pkg.version}`),
    __BUILD_ID__: JSON.stringify(buildId()),
  },
  worker: { format: 'es' },
  // The worker's one library, found before the first video is made: found late, the dev server reloads the page.
  optimizeDeps: { include: ['mediabunny'] },
  build: {
    target: 'esnext',
    // No source maps: the repository is to be private (PLAN-17).
    sourcemap: false,
    rollupOptions: {
      input: { app: 'index.html' },
    },
  },
  test: {
    environment: 'node',
    pool: 'forks',
    maxWorkers: 3,
    allowOnly: false,
    passWithNoTests: false,
    // The shared modules this tool imports are tested under its build values too, as in every tool that imports them.
    include: ['src/**/*.test.ts', '../shared/core/**/*.test.ts'],
  },
})
