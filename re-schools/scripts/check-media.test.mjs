// The media check's one file with no extension (UVT-14): pm-skills' version
// stamp, let in by its path and its contents. The check itself is run, on a
// copy of its scripts and the pinned media in a repository of the test's own.
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { devNull, tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// Each run of the check draws every placeholder, about two seconds on a quiet machine.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 })

const TOOL = fileURLToPath(new URL('..', import.meta.url))
const REFUSED = "is not one of the source's kinds of file"

/** The environment without a hook's Git variables, so none points the copy at this repository. */
const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))),
  GIT_CONFIG_GLOBAL: devNull,
  GIT_CONFIG_NOSYSTEM: '1',
}

let root = ''
let tool = ''

/** Runs git from the top of the copied repository, as here the folder above the tool's; it must succeed. */
function git(...args) {
  const ran = spawnSync('git', args, { cwd: root, env, encoding: 'utf8' })
  expect(ran.status, ran.stderr).toBe(0)
}

/** Writes one file in the copied tool's folder. */
function write(path, contents) {
  mkdirSync(join(tool, path, '..'), { recursive: true })
  writeFileSync(join(tool, path), contents)
}

/** Commits everything in the copied repository. */
function commit(subject) {
  git('add', '.')
  git('-c', 'user.name=test', '-c', 'user.email=test@example.invalid', 'commit', '-q', '-m', subject)
}

/** The check's exit code and everything it printed. */
function check(...args) {
  const ran = spawnSync(process.execPath, [join(tool, 'scripts', 'check-media.mjs'), ...args], { cwd: tool, env, encoding: 'utf8' })
  return { code: ran.status, out: `${ran.stdout}${ran.stderr}` }
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 're-schools-media-test-'))
  tool = join(root, 're-schools')
  for (const part of ['scripts', 'public', '.gitignore']) cpSync(join(TOOL, part), join(tool, part), { recursive: true })
  git('init', '-q')
  commit('the copy')
})
afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

it('lets in tools/VERSION when it is a bare release number, on disk and staged', () => {
  write('tools/VERSION', '5.1.7\n')
  git('add', '.')
  const { code, out } = check()
  expect(code, out).toBe(0)
  const files = check('--files-only')
  expect(files.code, files.out).toBe(0)
})

it('refuses tools/VERSION with anything else in it', () => {
  write('tools/VERSION', '5.1.7\nRIFF')
  const { code, out } = check()
  expect(code).toBe(1)
  expect(out).toContain(`tools/VERSION ${REFUSED}`)
})

it('refuses what is staged under that name, though the file on disk is the stamp', () => {
  write('tools/VERSION', 'not a release\n')
  git('add', 're-schools/tools/VERSION')
  write('tools/VERSION', '5.1.7\n')
  const { code, out } = check()
  expect(code).toBe(1)
  expect(out).toMatch(/staged.*re-schools\/tools\/VERSION is not one of the source's kinds of file/)
})

it('refuses what a commit still to be pushed holds under that name, though the stamp replaced it', () => {
  write('tools/VERSION', 'not a release\n')
  commit('the wrong contents')
  write('tools/VERSION', '5.1.7\n')
  commit('the stamp')
  const { code, out } = check()
  expect(code).toBe(1)
  expect(out).toMatch(/commit.*re-schools\/tools\/VERSION is not one of the source's kinds of file/)
})

it('refuses the same number at any other path with no extension', () => {
  write('VERSION', '5.1.7\n')
  const { code, out } = check()
  expect(code).toBe(1)
  expect(out).toContain(`VERSION ${REFUSED}`)
  expect(out).not.toContain('tools/VERSION')
})
