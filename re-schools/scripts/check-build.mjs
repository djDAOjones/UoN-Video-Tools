#!/usr/bin/env node
// The gate's build check (UVT-12): a production build into a temporary folder
// outside the checkout, so the gate writes nothing here, then two looks.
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

const out = mkdtempSync(join(tmpdir(), 're-schools-build-'))
// The exit code is set, never forced: `process.exit()` here would skip the `finally` and leave the folder behind.
try {
  const built = spawnSync('npx', ['vite', 'build', '--outDir', out, '--emptyOutDir'], { cwd: tool, stdio: 'inherit', env: { ...process.env, RE_SCHOOLS_MEDIA: 'placeholder' } })
  if (built.status !== 0) {
    process.exitCode = built.status ?? 1
  } else {
    const wrong = buildProblems(out, readBuildRecord(buildRecordPath(out)))
    const assets = readdirSync(join(out, 'assets'))
    if (!assets.some((name) => /^render\.worker-.*\.js$/.test(name))) wrong.push('the build lacks the render worker')
    if (!assets.some((name) => name.endsWith('.js') && readFileSync(join(out, 'assets', name), 'utf8').includes(PLACEHOLDER_NOTICE))) {
      wrong.push('the page does not say it holds placeholders')
    }
    if (wrong.length > 0) {
      for (const problem of wrong) console.error(`check-build: ${problem}`)
      process.exitCode = 1
    } else {
      console.log(`check-build: the page and its worker are in the build, and every other file in it is one of the ${mediaPins().published.size} pinned media files or a pinned import: fit for a public host`)
    }
  }
} finally {
  rmSync(out, { recursive: true, force: true })
  rmSync(buildRecordPath(out), { force: true })
}
