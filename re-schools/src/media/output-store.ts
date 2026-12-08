/**
 * The finished videos kept in the browser's private storage (UVT-12). Each
 * video is written under a name of its own, so two tabs never read or write
 * over each other's, and the page holds a lock named for the file for as long
 * as it shows the video. A file no page holds was left by a closed tab or a
 * cancelled job, and is removed.
 */
import { OUTPUT_STORE } from '../config/media'
import type { RenderOutcome } from './messages'

/** The storage as this module uses it; the browser's own behind `browserStore`, a stand-in in tests. */
export interface OutputStore {
  /** The names of every file kept. */
  readonly names: () => Promise<string[]>
  /** A file's content. */
  readonly read: (name: string) => Promise<Blob>
  /** Remove a file; a file not there is no error. */
  readonly remove: (name: string) => Promise<void>
  /** Hold a name until the function returned is called. */
  readonly hold: (name: string) => Promise<() => void>
  /** Run the work only while no page holds the name. */
  readonly ifFree: (name: string, work: () => Promise<void>) => Promise<void>
}

/** A new name for one video's file. */
export function newOutputName(): string {
  return `${OUTPUT_STORE.prefix}${crypto.randomUUID()}${OUTPUT_STORE.extension}`
}

/** A UUID as `crypto.randomUUID()` writes one: version 4, its variant 8, 9, a or b, in lower case. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

/**
 * Whether a name in the storage is one this tool wrote: a name `newOutputName`
 * makes, or the first build's one fixed name. Nothing else is ever removed:
 * the storage is shared by every page of the site.
 */
export function isOutputName(name: string): boolean {
  if (name === OUTPUT_STORE.firstName) return true
  if (!name.startsWith(OUTPUT_STORE.prefix) || !name.endsWith(OUTPUT_STORE.extension)) return false
  return UUID.test(name.slice(OUTPUT_STORE.prefix.length, name.length - OUTPUT_STORE.extension.length))
}

/**
 * The finished video as something the page can play and save.
 *
 * @param store - The storage, or null where the browser has none.
 * @param name - The job's own file name, or null for a job made in memory.
 * @param outcome - What the worker reported.
 * @returns The video: from the worker's memory, or from the job's own file.
 */
export async function collectOutput(store: OutputStore | null, name: string | null, outcome: RenderOutcome): Promise<Blob> {
  if (outcome.buffer !== null) return new Blob([outcome.buffer], { type: 'video/mp4' })
  if (store === null || name === null) throw new Error('The finished video could not be read back from this browser’s storage.')
  return store.read(name)
}

/** Remove every video that no page holds: what closed tabs and cancelled jobs left behind. */
export async function sweepOutputs(store: OutputStore): Promise<void> {
  for (const name of await store.names()) {
    if (isOutputName(name)) await store.ifFree(name, () => store.remove(name))
  }
}

/** The browser's private storage and its locks, or null where it has either missing. */
export function browserStore(): OutputStore | null {
  if (typeof navigator === 'undefined' || !('storage' in navigator) || !('locks' in navigator)) return null
  const root = (): Promise<FileSystemDirectoryHandle> => navigator.storage.getDirectory()
  return {
    names: async () => {
      const names: string[] = []
      for await (const name of (await root()).keys()) names.push(name)
      return names
    },
    read: async (name) => (await (await root()).getFileHandle(name)).getFile(),
    remove: async (name) => {
      try {
        await (await root()).removeEntry(name)
      } catch {
        // Not there, or still being let go by a worker just ended: the next sweep takes it.
      }
    },
    hold: (name) =>
      new Promise((resolve, reject) => {
        navigator.locks
          .request(name, () => new Promise<void>((release) => resolve(release)))
          .catch((cause: unknown) => reject(cause instanceof Error ? cause : new Error(String(cause))))
      }),
    ifFree: async (name, work) => {
      await navigator.locks.request(name, { ifAvailable: true }, async (lock) => {
        if (lock !== null) await work()
      })
    },
  }
}
