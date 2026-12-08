#!/usr/bin/env node
// The gate's build check (UVT-12): a production build into a temporary folder
// outside the checkout, so the gate writes nothing here, then a look that the
// page and its worker came out. Exit 1 says what is missing.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const out = mkdtempSync(join(tmpdir(), 're-schools-build-'))
// The exit code is set, never forced: `process.exit()` here would skip the `finally` and leave the folder behind.
try {
  const built = spawnSync('npx', ['vite', 'build', '--outDir', out, '--emptyOutDir'], { stdio: 'inherit' })
  if (built.status !== 0) {
    process.exitCode = built.status ?? 1
  } else {
    const missing = []
    if (!existsSync(join(out, 'index.html'))) missing.push('index.html')
    const assets = existsSync(join(out, 'assets')) ? readdirSync(join(out, 'assets')) : []
    if (!assets.some((name) => /^render\.worker-.*\.js$/.test(name))) missing.push('the render worker')
    if (!existsSync(join(out, 'media', 'fonts', 'source-sans-3-regular.woff2'))) missing.push('the card font')
    if (missing.length > 0) {
      console.error(`check-build: the build lacks ${missing.join(', ')}`)
      process.exitCode = 1
    } else {
      console.log('check-build: the page, its worker and its media are in the build')
    }
  }
} finally {
  rmSync(out, { recursive: true, force: true })
}
