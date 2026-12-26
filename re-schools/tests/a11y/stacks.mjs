// UVT-58: this tool's own, not the pack's: what a stopped browser's threads were waiting in, on Linux, where there is no
// `sample` and GitHub's runner has no debugger. A thread that waits tells its stack's address in /proc; the stack is read
// from the process's memory, which its parent's parents may do and which pauses nothing, and each word on it that points
// just past a call in the browser's own code is kept. Read so, a stack also holds calls that have since returned: the names
// near its top are to be trusted most. The browser Playwright brings keeps its functions' names, looked up as the run ends.
// It only reads. It goes with stuck.mjs, once the cause is found.
import { Buffer } from 'node:buffer'
import { execFile } from 'node:child_process'
import { closeSync, openSync, readFileSync, readSync, writeFileSync } from 'node:fs'
import { promisify } from 'node:util'

const run = promisify(execFile)

/** How much of each stack is read, and how many calls of it are kept. */
const STACK_BYTES = 48 * 1024
const CALLS_KEPT = 60
const WORD = 8
/** The longest x86-64 call through an address, in bytes. */
const LONGEST_CALL = 7
const NAME_KEPT = 140
/** Calls that say nothing of a wait: what earlier allocations left behind on the stack. */
const LEFT_BEHIND = /partition_alloc|allocator_shim|^operator new|^malloc|^calloc/

// Where the browser's own file is in the process, and its code within that.
const mapped = (pid) => {
  const rows = readFileSync(`/proc/${pid}/maps`, 'utf8')
    .split('\n')
    .flatMap((line) => {
      const [, from, to, access, file] = /^([0-9a-f]+)-([0-9a-f]+) (\S+) \S+ \S+ \d+ +(\/.*)$/.exec(line) ?? []
      return file === undefined || !/headless_shell|chrom/i.test(file) ? [] : [{ from: parseInt(from, 16), to: parseInt(to, 16), access, file }]
    })
  if (rows.length === 0) return null
  const { from, file } = rows[0]
  const own = rows.filter((row) => row.file === file)
  return { file, base: from, code: own.filter((row) => row.access.includes('x')) }
}

// Whether the bytes end in a call: a near one, or one through a register or an address.
const endsInCall = (bytes) =>
  bytes[LONGEST_CALL - 5] === 0xe8 ||
  [2, 3, 4, 6, 7].some((back) => bytes[LONGEST_CALL - back] === 0xff && ((bytes[LONGEST_CALL - back + 1] >> 3) & 7) === 2)

/**
 * The calls on a waiting thread's stack, newest first, as places in the browser's file.
 * @param {string} pid The process.
 * @param {string} tid Its thread.
 * @returns {{ file: string, calls: number[] } | null} Null where the thread is running, or may not be read.
 */
export const callsOf = (pid, tid) => {
  let memory = null
  try {
    // "number arguments... stack code", or "running".
    const words = readFileSync(`/proc/${pid}/task/${tid}/syscall`, 'utf8').trim().split(' ')
    const top = Number(words.at(-2))
    const browser = mapped(pid)
    if (words.length < 3 || !Number.isSafeInteger(top) || browser === null) return null
    memory = openSync(`/proc/${pid}/mem`, 'r')
    // A stack may end before all of this: read by pages until one is refused.
    const stack = Buffer.alloc(STACK_BYTES)
    let had = 0
    while (had < STACK_BYTES) {
      const some = Math.min(4096 - ((top + had) % 4096), STACK_BYTES - had)
      // None at all is the answer of a process that has ended since its memory was opened.
      let got = 0
      try {
        got = readSync(memory, stack, had, some, top + had)
      } catch {
        break
      }
      if (got === 0) break
      had += got
    }
    const calls = []
    const before = Buffer.alloc(LONGEST_CALL)
    for (let at = 0; at + WORD <= had && calls.length < CALLS_KEPT; at += WORD) {
      const place = Number(stack.readBigUInt64LE(at))
      if (!browser.code.some(({ from, to }) => place > from + LONGEST_CALL && place < to)) continue
      if (readSync(memory, before, 0, LONGEST_CALL, place - LONGEST_CALL) < LONGEST_CALL) return null
      if (endsInCall(before)) calls.push(place - browser.base)
    }
    return { file: browser.file, calls }
  } catch {
    return null
  } finally {
    if (memory !== null) closeSync(memory)
  }
}

/**
 * The stacks read in a run written out by name, once no test is left to be held up by the looking up.
 * @param {string} to The file to write.
 * @param {{ who: string, file: string, calls: number[] }[]} stacks The stacks.
 */
export const writeStacks = async (to, stacks) => {
  const plain = (place) => `0x${place.toString(16)}`
  const names = new Map()
  try {
    const most = { maxBuffer: 1 << 29, timeout: 60_000 }
    const { stdout } = await run('nm', ['-n', '--defined-only', stacks[0].file], most)
    const wanted = [...new Set(stacks.flatMap(({ calls }) => calls))].sort((a, b) => a - b)
    let next = 0
    let last = ''
    for (const [, place, name] of stdout.matchAll(/^([0-9a-f]+) [tTwWiu] (\S+)/gm)) {
      const from = parseInt(place, 16)
      while (next < wanted.length && wanted[next] < from) names.set(wanted[next++], last)
      if (next === wanted.length) break
      last = name
    }
    const mangled = [...new Set(names.values())].filter(Boolean)
    if (mangled.length > 0) {
      const read = (await run('c++filt', mangled, most)).stdout.split('\n')
      const said = new Map(mangled.map((name, i) => [name, read[i]]))
      for (const [place, name] of names) names.set(place, said.get(name) || name)
    }
  } catch {
    // Without the tools the places alone are written: the same browser's file gives their names later.
  }
  const lines = stacks.flatMap(({ who, calls }) => [
    who,
    ...calls.filter((place) => !LEFT_BEHIND.test(names.get(place) ?? '')).map((place) => `    ${plain(place)} ${(names.get(place) ?? '').slice(0, NAME_KEPT)}`),
  ])
  writeFileSync(to, `${lines.join('\n')}\n`)
}
