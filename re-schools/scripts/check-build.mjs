#!/usr/bin/env node
// The gate's build check (UVT-12): a production build into a temporary folder
// outside the checkout, so the gate writes nothing here, then two looks.
//
// It does so twice: the build Pages carries, and the flat Xerte build (UVT-18),
// `vite build --mode xerte`, which must also hold no folder.
//
// That the page and its worker came out. And that the build is one a public
// host may carry: it is made with `RE_SCHOOLS_MEDIA=placeholder`, as GitHub
// makes it, and every file in it is then held to `scripts/media-manifest.json`
// and to the record of the files Vite wrote, by `buildProblems` in
// `scripts/private-media.mjs`, as `npm run build` holds its own.
// Under `media/` there is exactly the pinned set, each file whole by its
// SHA-256; any other file is the page, a script, a stylesheet or an import the
// manifest pins; no script or stylesheet carries a picture, sound, film or
// face inline; nothing is a link. The build itself stops on a media file the
// source imports that the manifest does not pin, as a file or as text
// (`vite.config.ts`). So media that reaches a build by `public/`, by an import
// or inlined is caught here, whatever route it took. Exit 1 says what is wrong.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { buildProblems, buildRecordPath, mediaPins, readBuildRecord } from './private-media.mjs'

const tool = fileURLToPath(new URL('..', import.meta.url))

/** The words the page shows only where it holds placeholders. */
const PLACEHOLDER_NOTICE = 'placeholder pictures and music'

/**
 * Builds into a temporary folder outside the checkout, as GitHub builds, and
 * says what is wrong with the build: none where it is fit for a public host.
 * @param {{ label: string, args: string[], flat: boolean }} build the build's name, Vite's extra arguments and its layout
 * @returns {string[] | null} each problem, or null where the build itself failed
 */
function checkBuild({ label, args, flat }) {
  const out = mkdtempSync(join(tmpdir(), 're-schools-build-'))
  try {
    const built = spawnSync('npx', ['vite', 'build', ...args, '--outDir', out, '--emptyOutDir'], { cwd: tool, stdio: 'inherit', env: { ...process.env, RE_SCHOOLS_MEDIA: 'placeholder' } })
    if (built.status !== 0) return null
    const wrong = buildProblems(out, readBuildRecord(buildRecordPath(out)), { flat }).map((problem) => `${label}: ${problem}`)
    // The scripts are in assets/, or beside the page in the flat Xerte build (UVT-18), which holds no folder at all.
    const scripts = flat ? out : join(out, 'assets')
    const entries = readdirSync(out, { withFileTypes: true })
    if (flat && entries.some((entry) => !entry.isFile())) wrong.push(`${label}: the build is not flat: ${entries.filter((entry) => !entry.isFile()).map((entry) => entry.name).join(', ')}`)
    const assets = readdirSync(scripts)
    if (!assets.some((name) => /^render\.worker-.*\.js$/.test(name))) wrong.push(`${label}: the build lacks the render worker`)
    if (!assets.some((name) => name.endsWith('.js') && readFileSync(join(scripts, name), 'utf8').includes(PLACEHOLDER_NOTICE))) {
      wrong.push(`${label}: the page does not say it holds placeholders`)
    }
    return wrong
  } finally {
    rmSync(out, { recursive: true, force: true })
    rmSync(buildRecordPath(out), { force: true })
  }
}

// The exit code is set, never forced: `process.exit()` here would skip a `finally` and leave a folder behind.
const builds = [
  { label: 'the build', args: [], flat: false },
  { label: 'the Xerte build', args: ['--mode', 'xerte'], flat: true },
]
for (const build of builds) {
  const wrong = checkBuild(build)
  if (wrong === null) {
    process.exitCode = 1
    console.error(`check-build: ${build.label} failed`)
  } else if (wrong.length > 0) {
    for (const problem of wrong) console.error(`check-build: ${problem}`)
    process.exitCode = 1
  } else {
    console.log(`check-build: ${build.label}: the page and its worker are in it, and every other file in it is one of the ${mediaPins().published.size} pinned media files or a pinned import: fit for a public host`)
  }
}
