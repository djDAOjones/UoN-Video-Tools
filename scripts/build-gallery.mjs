// Builds the page kit's proof page (UVT-25): shared/gallery/, every part of
// shared/ui/ in every state it has, as a tool's Vite build would bundle it. For
// the accessibility gate's server (scripts/serve-lobby.mjs) alone, into a
// folder that server makes and removes: no script a package offers and no step
// of the deploy calls it, and scripts/build-gallery.test.mjs holds that so.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const SOURCE = fileURLToPath(new URL('../shared/gallery/', import.meta.url))

/**
 * Bundles the proof page in memory, its addresses relative, so it works wherever its folder is served.
 *
 * @returns {Promise<Map<string, string | Uint8Array>>} each file's path in the build and its contents
 */
async function bundle() {
  const built = await build({
    configFile: false,
    root: SOURCE,
    base: './',
    logLevel: 'warn',
    build: { write: false, target: 'esnext', rolldownOptions: { checks: { pluginTimings: false } } },
  })
  if (Array.isArray(built) || !('output' in built)) throw new Error('the proof page did not build as one bundle')
  return new Map(built.output.map((file) => [file.fileName, file.type === 'chunk' ? file.code : file.source]))
}

/** @type {ReturnType<typeof bundle> | undefined} */
let bundled

/**
 * Writes the proof page into a folder, made if missing. It is bundled once in a process: the source does not change
 * under a run of the gate or its tests, and each of those tests serves a build of its own.
 *
 * @param {string} dir the folder to write
 * @returns {Promise<void>}
 */
export async function buildGallery(dir) {
  bundled ??= bundle()
  for (const [name, contents] of await bundled) {
    const file = join(dir, name)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, contents)
  }
}
