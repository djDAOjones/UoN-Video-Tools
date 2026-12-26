// Copied from the UoN Video Finisher at 27f51dd (VNG-1): its build id,
// BASE_PATH, port and sourcemap handling, without its branding-asset plugins,
// its Xerte mode (VNG-9's) or its audio tests' timeout. The app pack's forms
// kind merged in (VNG-14), its vite.config.mjs and vitest.config.mjs not kept
// beside this file, which Vite and Vitest would read first: its test runner's
// settings; its IBM Plex alias went in VNG-15, as the brand pack owns the
// typeface and no Plex is loaded. The seed's base path, port and build target
// stay, so the preview builds as before; no React plugin, as the pack has
// none: Vite reads the tsconfig's JSX. The brand pack is Vite's mode's
// (VNG-2, `../shared/brand/packs.mjs` since VNG-17), as the Finisher's edition is (VH-129).

import { execSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { type Plugin, searchForWorkspaceRoot } from 'vite'
import { defineConfig } from 'vitest/config'

import pkg from './package.json' with { type: 'json' }
import { BRANDS, packForMode, readPack } from '../shared/brand/packs.mjs'

/**
 * Build identity, the rules file's two-part version identity. Product version
 * answers "what release is this?"; build id answers "exactly what code is
 * live?". Both are non-secret and safe to copy.
 */
function buildId(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  let sha = 'nogit'
  try {
    sha = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
  } catch {
    // Not a git checkout (e.g. an extracted tarball). A build without a
    // commit trace is worth shipping; a build that fails to exist is not.
  }
  return `v${pkg.version}+${stamp}.${sha}`
}

/**
 * A pack's licences (VNG-2): each `.txt` in its `assets/`, such as a font's
 * licence, emitted under its own name beside the assets the build hashes, as
 * the licence asks to travel with the file. The page refers to none of them,
 * so Vite would leave them out.
 */
function packLicences(folder: string): Plugin {
  const assets = join(folder, 'assets')
  return {
    name: 'pack-licences',
    apply: 'build',
    generateBundle() {
      if (!existsSync(assets)) return
      for (const name of readdirSync(assets).filter((file) => file.endsWith('.txt'))) {
        this.emitFile({ type: 'asset', fileName: `assets/${name}`, source: readFileSync(join(assets, name)) })
      }
    },
  }
}

/**
 * Vite's and Vitest's one configuration for Name Graphics: the seed's build
 * (base path, port, build identity, sourcemaps, `index.html` the input) with
 * the forms kind's test-runner settings merged in, for the brand pack the
 * mode names (VNG-2): Vite's own modes build the neutral pack, `--mode <id>`
 * another, and a mode naming no pack stops here.
 */
export default defineConfig(({ mode }) => {
  const pack = packForMode(mode)
  const { name, logo, languageKey, translationFeedback } = readPack(pack)
  return {
    // A GitHub Pages project site serves from `/<repo>/`, not the root. The
    // deploy workflow sets BASE_PATH; local dev leaves it unset and stays at
    // `/`. Runtime asset URLs read `import.meta.env.BASE_URL` so they follow
    // this automatically.
    base: process.env['BASE_PATH'] ?? '/',
    server: {
      // Honour PORT when something upstream assigns one (preview tooling, a
      // container, a shared machine). Falls back to Vite's default otherwise,
      // and `strictPort` stays off so a neighbour holding 5173 moves us rather
      // than stopping us.
      port: Number(process.env['PORT']) || 5173,
      // The shared code sits beside this folder, at the repository's root
      // (`../shared/`, the parent's, UVT-2): the dev server may read it as well
      // as this folder. A build reads it from disk and needs no leave.
      fs: {
        allow: [searchForWorkspaceRoot(import.meta.dirname), resolve(import.meta.dirname, '../shared')],
      },
    },
    plugins: [packLicences(join(BRANDS, pack))],
    resolve: {
      // The active pack's folder, the one place the page reads a brand from: its
      // colours and faces (`src/styles/app.css`), its styles (`src/config/styles.ts`) and its logo (`src/ui/brand.ts`).
      alias: { '@brand': join(BRANDS, pack) },
    },
    define: {
      __APP_VERSION__: JSON.stringify(`v${pkg.version}`),
      __BUILD_ID__: JSON.stringify(buildId()),
      // The active pack's data the page uses; its words are the build check's alone.
      __BRAND__: JSON.stringify({ name, logo, languageKey, translationFeedback }),
    },
    build: {
      target: 'esnext',
      // Kept, as the Finisher re-decided on 2026-08-26 rather than assumed.
      // Shipping sourcemaps normally exposes source — but this repository is
      // PUBLIC, so every line they reveal is already at
      // github.com/djDAOjones/Video-Name-Graphics, and they are what make a
      // diagnostics bundle name real functions instead of minified identifiers.
      // Revisit if the repository ever goes private: that, not the deploy, is
      // the condition this rests on.
      sourcemap: true,
      rollupOptions: {
        input: { app: 'index.html' },
      },
    },
    test: {
      // The app pack's runner settings: no jsdom (the interface is tested in a
      // real browser by the accessibility pack), forked workers capped at three,
      // a stray `only` or a run that finds no test failing it.
      environment: 'node',
      pool: 'forks',
      maxWorkers: 3,
      allowOnly: false,
      passWithNoTests: false,
      // The shared core's tests run here too, under this tool's build-time
      // values: Name Graphics depends on them (UVT-2).
      // `.test.tsx` runs wherever `.test.ts` does, so none is type-checked and
      // never run (VNG-27, held by test/test-lists.test.ts). A test is
      // given no page here all the same: the interface's own checks are the
      // browser's, in tests/a11y/.
      // The shared packs' tests run here for the same reason: their contrast,
      // their readers and each pack's own rules (VNG-17).
      include: ['test/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}', '../shared/core/**/*.test.{ts,tsx}', '../shared/brand/**/*.test.{ts,tsx}'],
    },
  }
})
