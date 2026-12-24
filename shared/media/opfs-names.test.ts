/**
 * The names a browser files a tool's jobs under, over a store held in memory.
 *
 * They are the tool's, passed in and used exactly: one wrong character and a
 * tool stops seeing the scratch it left before, or sweeps a directory whose
 * lock it never asked about.
 */

import {
  BufferTarget,
  EncodedAudioPacketSource,
  EncodedPacket,
  Mp4OutputFormat,
  Output,
  type Target,
} from 'mediabunny'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { OpfsWorkspace, sweepOrphanedJobs, type StoreNames } from './opfs'

/** These tests' own names, no tool's. */
const NAMES: StoreNames = { rootDirectory: 'a-tools-jobs', lockPrefix: 'a-tool/job=' }
const OTHERS: StoreNames = { rootDirectory: 'another-tools-jobs', lockPrefix: 'another:' }

/** A directory in memory, as much of one as the store uses. */
class Directory {
  readonly directories = new Map<string, Directory>()
  readonly files = new Map<string, SyncFile>()

  getDirectoryHandle(name: string): Promise<Directory> {
    const found = this.directories.get(name) ?? new Directory()
    this.directories.set(name, found)
    return Promise.resolve(found)
  }
  getFileHandle(name: string): Promise<SyncFile> {
    const found = this.files.get(name) ?? new SyncFile()
    this.files.set(name, found)
    return Promise.resolve(found)
  }
  removeEntry(name: string): Promise<void> {
    if (!this.directories.delete(name) && !this.files.delete(name)) {
      return Promise.reject(new Error(`nothing called ${name}`))
    }
    return Promise.resolve()
  }
  async *keys() {
    await Promise.resolve()
    yield* [...this.directories.keys()]
  }
}

/** A file whose access handle works only when asked for on the file itself, as a browser's does. */
class SyncFile {
  bytes: number[] = []
  readonly calls: string[] = []

  createSyncAccessHandle() {
    if (!(this instanceof SyncFile)) throw new TypeError('Illegal invocation')
    return Promise.resolve({
      truncate: (size: number) => {
        this.bytes.length = size
        this.calls.push(`truncate ${size}`)
      },
      write: (data: Uint8Array, { at }: { at: number }) => {
        data.forEach((byte, index) => (this.bytes[at + index] = byte))
        return data.length
      },
      flush: () => this.calls.push('flush'),
      close: () => this.calls.push('close'),
    })
  }
  getFile(): Promise<File> {
    return Promise.resolve(new File([Uint8Array.from(this.bytes)], 'out'))
  }
}

let disk: Directory
let held: Set<string>
let asked: string[]

beforeEach(() => {
  disk = new Directory()
  held = new Set()
  asked = []
  vi.stubGlobal('navigator', {
    storage: { getDirectory: () => Promise.resolve(disk) },
    locks: {
      request: async (
        name: string,
        _options: { ifAvailable: true },
        work: (lock: object | null) => Promise<unknown>,
      ) => {
        asked.push(name)
        if (held.has(name)) return work(null)
        held.add(name)
        try {
          return await work({ name })
        } finally {
          held.delete(name)
        }
      },
    },
  })
  return () => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  }
})

const jobsUnder = (names: StoreNames) => [
  ...(disk.directories.get(names.rootDirectory)?.directories.keys() ?? []),
]

describe('the names a tool passes in', () => {
  it('files a job under the root directory, its lock under the prefix', async () => {
    const workspace = await OpfsWorkspace.open('job-1', NAMES)
    const [directory] = jobsUnder(NAMES)
    expect(directory).toMatch(/^s[0-9a-f]{8}-job-1$/)
    expect([...disk.directories.keys()]).toEqual(['a-tools-jobs'])
    expect([...held]).toEqual([`a-tool/job=${directory}`])
    await workspace.dispose()
  })

  it('takes the directory and the lock away together', async () => {
    const workspace = await OpfsWorkspace.open('job-1', NAMES)
    await workspace.dispose()
    expect(jobsUnder(NAMES)).toEqual([])
    await vi.waitFor(() => expect(held.size).toBe(0))
  })

  it('sweeps what a dead tab left, and nothing a live one holds', async () => {
    const workspace = await OpfsWorkspace.open('job-1', NAMES)
    const [live] = jobsUnder(NAMES)
    await (await disk.getDirectoryHandle(NAMES.rootDirectory)).getDirectoryHandle('s0-job-9')
    asked = []
    expect(await sweepOrphanedJobs(NAMES)).toBe(1)
    expect(jobsUnder(NAMES)).toEqual([live])
    expect(asked).toEqual([`a-tool/job=${live}`, 'a-tool/job=s0-job-9'])
    await workspace.dispose()
  })

  it('never asks about a job it is told to keep', async () => {
    const workspace = await OpfsWorkspace.open('job-1', NAMES)
    asked = []
    held.clear()
    expect(await sweepOrphanedJobs(NAMES, ['job-1'])).toBe(0)
    expect(asked).toEqual([])
    await workspace.dispose()
  })

  it("leaves another tool's jobs alone", async () => {
    await (await disk.getDirectoryHandle(OTHERS.rootDirectory)).getDirectoryHandle('s0-job-9')
    expect(await sweepOrphanedJobs(NAMES)).toBe(0)
    expect(jobsUnder(OTHERS)).toEqual(['s0-job-9'])
  })
})

/** Writes a short file as a job does: the sound first, then back to its start to say how long it was. */
async function mux(target: Target): Promise<void> {
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target })
  const source = new EncodedAudioPacketSource('pcm-s16')
  output.addAudioTrack(source)
  await output.start()
  const decoderConfig = { codec: 'pcm-s16', numberOfChannels: 1, sampleRate: 8_000 }
  for (let index = 0; index < 5; index++) {
    const bytes = new Uint8Array(1_600).fill(index + 1)
    await source.add(new EncodedPacket(bytes, 'key', index / 10, 0.1), { decoderConfig })
  }
  await output.finalize()
}

describe('a file written through a sync access handle', () => {
  it('starts empty, takes writes where they are placed, and is closed once', async () => {
    // The file's header holds the time it was made, to the second.
    vi.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000)
    const workspace = await OpfsWorkspace.open('job-1', NAMES)
    const output = await workspace.createFile('out.mp4')
    await mux(output.target)
    const inMemory = new BufferTarget()
    await mux(inMemory)
    const [directory] = [...disk.directories.get(NAMES.rootDirectory)!.directories.values()]
    const file = directory!.files.get('out.mp4')!
    const written = new Uint8Array(await (await output.finish()).arrayBuffer())
    expect(written).toEqual(new Uint8Array(inMemory.buffer!))
    await workspace.dispose()
    expect(file.calls).toEqual(['truncate 0', 'flush', 'close'])
  })

  it('is closed by a disposal that comes first', async () => {
    const workspace = await OpfsWorkspace.open('job-1', NAMES)
    await workspace.createFile('out.mp4')
    const [directory] = [...disk.directories.get(NAMES.rootDirectory)!.directories.values()]
    const file = directory!.files.get('out.mp4')!
    await workspace.dispose()
    expect(file.calls).toEqual(['truncate 0', 'close'])
    await expect(workspace.createFile('more.mp4')).rejects.toThrow('already been disposed')
  })
})
