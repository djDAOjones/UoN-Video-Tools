/**
 * The OPFS working store.
 *
 * Scratch space, not a database — but it outlives a reload, so it follows the
 * Finisher's "OPFS working-store checklist" (`project/engineering.md`): one directory
 * per job, cleanup on every exit path including cancel, handles closed before
 * files are removed, and orphans swept at start.
 *
 * Writes prefer a `FileSystemSyncAccessHandle` wrapped as a `WritableStream`
 * over `createWritable()`. Both satisfy Mediabunny's `StreamTarget`, but
 * `createWritable()` stages through a temporary file and copies on close — at
 * multi-gigabyte output that is a second full write of the whole file. Sync
 * access handles write in place.
 *
 * They are also worker-only, which is where the job runs and so is normally
 * fine. `createWritable()` is kept as a fallback rather than letting this
 * module be silently unusable anywhere else: the acceptance harness drives the
 * same pipeline from the main thread, and a storage layer that works in only
 * one context is a storage layer that cannot be tested from the other. The
 * worker-only handle is therefore described here, not named: a page's types
 * have no such name.
 *
 * The Finisher's (`finisher/src/media/opfs.ts`, UVT-34).
 * The section numbers are its specification's, the VH IDs its record's.
 */

import { StreamTarget, type StreamTargetChunk } from 'mediabunny'

import { log } from '../core/logger'

/**
 * The names a browser files a tool's jobs under. A tool never changes them
 * once it has shipped: a new name orphans what a person has stored.
 */
export interface StoreNames {
  /** Every job's scratch lives under this one directory, so a sweep knows where to look. */
  readonly rootDirectory: string
  /** What a job's lock is called before its directory's name, any separator included. */
  readonly lockPrefix: string
}

/** What this file uses of a `FileSystemSyncAccessHandle`, a name only a worker's types have. */
interface SyncAccessHandle {
  truncate(newSize: number): void
  write(buffer: Uint8Array<ArrayBuffer>, options: { at: number }): number
  flush(): void
  close(): void
}

/** A file handle as a worker has it; on a page the method is missing. */
interface MaybeSyncFileHandle {
  readonly createSyncAccessHandle?: () => Promise<SyncAccessHandle>
}

/**
 * This context's share of the directory namespace.
 *
 * OPFS is ORIGIN-scoped, so every tab sees the same root. Job ids come from a
 * per-worker counter, which means two tabs both open `job-1` and write into the
 * same directory. The prefix makes that impossible. It is deliberately not
 * derived from anything persistent — a reload is a new session and its old
 * scratch is genuinely orphaned.
 */
const SESSION = `s${crypto.randomUUID().slice(0, 8)}`

/** The directory a job writes into. Distinct per tab; see {@link SESSION}. */
function directoryFor(jobId: string): string {
  return `${SESSION}-${jobId}`
}

/**
 * The lock a live job holds for as long as its directory must survive.
 *
 * Web Locks are origin-scoped, so they cross tabs, and the browser releases
 * them when the holder goes away — including a crash or a force-close, which
 * is precisely the case the sweep exists to clean up after. That is why this
 * is a lock rather than a heartbeat file or a timestamp: there is no threshold
 * to tune and no window in which a live job looks dead.
 */
function lockFor(names: StoreNames, directoryName: string): string {
  return `${names.lockPrefix}${directoryName}`
}

/**
 * Claims a job directory, holding the lock until the returned function runs.
 *
 * Resolving happens on GRANT, not on release: the promise handed to the lock
 * manager outlives this call by design, which is what keeps the claim alive
 * for the length of the job.
 *
 * @param names - The tool's names.
 * @param directoryName - The prefixed directory name; see {@link directoryFor}.
 * @returns A release function when the claim was granted, or `null` when it
 *   was not — no Web Locks, an existing holder, or a rejected request. A null
 *   return is never fatal: it means the directory is unprotected, not that the
 *   job cannot run.
 */
async function claimDirectory(
  names: StoreNames,
  directoryName: string,
): Promise<(() => void) | null> {
  if (!navigator.locks) return null
  try {
    return await new Promise<(() => void) | null>((granted, failed) => {
      void navigator.locks
        .request(
          lockFor(names, directoryName),
          { ifAvailable: true },
          (lock) =>
            new Promise<void>((release) => {
              if (!lock) {
                // The session prefix should make this unreachable. If it is
                // not, say so — an unheld lock is a directory another tab may
                // sweep out from under a running job.
                log.warn('opfs', 'job directory was already claimed', { directoryName })
                release()
                granted(null)
                return
              }
              granted(release)
            }),
        )
        .catch(failed)
    })
  } catch (cause) {
    log.warn('opfs', 'could not claim the job directory', {
      directoryName,
      reason: cause instanceof Error ? cause.message : String(cause),
    })
    return null
  }
}

/**
 * Removes one orphaned directory, but only while holding its lock.
 *
 * The decision and the deletion are one critical section on purpose (VH-58).
 * Testing the claim in one lock callback and deleting after it has been
 * released leaves a window in which the directory becomes live between the two
 * — which is the outcome the lock exists to prevent, arrived at by a longer
 * route.
 *
 * @param names - The tool's names.
 * @param directoryName - The directory to consider.
 * @param remove - Performs the removal. Called only inside a granted lock.
 * @returns Whether the directory was removed.
 */
async function removeIfUnclaimed(
  names: StoreNames,
  directoryName: string,
  remove: () => Promise<void>,
): Promise<boolean> {
  if (!navigator.locks) {
    // Every supported browser has Web Locks (Safari 15.4, Firefox 96), so this
    // is a should-not-happen. If it does, keep everything: leaking scratch
    // costs disk, and deleting another tab's finished output costs the user
    // their work.
    log.warn('opfs', 'no Web Locks; sweeping nothing rather than guessing', {})
    return false
  }
  return navigator.locks.request(
    lockFor(names, directoryName),
    { ifAvailable: true },
    async (lock) => {
      // `null` means a live holder. Anything else is ours for as long as this
      // callback's promise is pending, which is exactly the removal.
      if (!lock) return false
      await remove()
      return true
    },
  )
}

/**
 * Removes each orphan independently, and never one that is still claimed.
 *
 * Split out from {@link sweepOrphanedJobs} so the rule can be tested without a
 * browser: OPFS and Web Locks do not exist in Node, and the rule — attempt
 * every directory, remove only under a granted claim, and let a failure end
 * that directory rather than the sweep — is the part worth pinning.
 *
 * @param names - Directory names found under the jobs root.
 * @param attempt - Removes one directory if nobody claims it, and reports
 *   whether it did. A rejection is contained: uncertainty must not delete a
 *   user's output, and must not abandon the orphans after it either.
 * @returns How many directories were removed.
 */
export async function sweepUnclaimed(
  names: readonly string[],
  attempt: (name: string) => Promise<boolean>,
): Promise<number> {
  let removed = 0
  for (const name of names) {
    // Per entry, not per sweep. A directory can be undeletable — a handle
    // somewhere still holds a file open — and letting that throw abandoned
    // every orphan after it in the list. Found in Firefox, VH-35.
    const gone = await attempt(name).catch((cause: unknown) => {
      log.warn('opfs', 'could not remove an orphaned job directory', {
        name,
        reason: cause instanceof Error ? cause.message : String(cause),
      })
      return false
    })
    if (gone) removed++
  }
  return removed
}

/**
 * Removes scratch left behind by a crashed or force-closed tab.
 *
 * Runs at worker boot, when this context has no jobs of its own — so the
 * directories it finds belong to OTHER TABS, and it cannot see their job ids.
 * Sweeping on directory name alone is what made a second tab destroy the
 * first tab's in-flight scratch and its finished-but-unsaved output (VH-35).
 * A directory is removed only while this context holds its lock (VH-58).
 *
 * @param names - The tool's names.
 * @param keepJobIds - This context's own live jobs. Redundant while they hold
 *   their locks, and kept as belt and braces for the ones that do not.
 * @returns How many orphaned directories were removed.
 */
export async function sweepOrphanedJobs(
  names: StoreNames,
  keepJobIds: readonly string[] = [],
): Promise<number> {
  let removed = 0
  try {
    const root = await jobsRoot(names)
    const keep = new Set(keepJobIds.map(directoryFor))
    // `keys()` is an async iterator on the directory handle; the DOM lib does
    // not type it yet.
    const directory = root as FileSystemDirectoryHandle & {
      keys(): AsyncIterableIterator<string>
    }
    const found: string[] = []
    for await (const name of directory.keys()) if (!keep.has(name)) found.push(name)

    removed = await sweepUnclaimed(found, (name) =>
      removeIfUnclaimed(names, name, () => root.removeEntry(name, { recursive: true })),
    )
    if (removed > 0) log.info('opfs', 'swept orphaned job directories', { removed })
  } catch (cause) {
    // A failed sweep costs disk, not correctness. Never let it stop a job.
    log.warn('opfs', 'orphan sweep failed', {
      reason: cause instanceof Error ? cause.message : String(cause),
    })
  }
  return removed
}

async function jobsRoot(names: StoreNames): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory()
  return root.getDirectoryHandle(names.rootDirectory, { create: true })
}

/** A file being written, and the means to finish or abandon it. */
export interface OpfsOutputFile {
  /** Hand this to a Mediabunny `Output`. */
  readonly target: StreamTarget
  /** Closes the handle and returns the finished bytes. */
  finish(): Promise<File>
}

export class OpfsWorkspace {
  readonly jobId: string
  private readonly names: StoreNames
  private readonly directoryName: string
  private readonly directory: FileSystemDirectoryHandle
  private readonly openHandles = new Set<SyncAccessHandle>()
  /**
   * Anything else holding a file open. An unreleased handle blocks removal,
   * and removal failing is precisely what acceptance criterion 8 forbids — so
   * every path that opens something registers how to let go of it.
   */
  private readonly releases = new Set<() => Promise<void>>()
  private disposed = false
  /** Drops this job's claim. Held from before the directory existed; see {@link claimDirectory}. */
  private releaseClaim: (() => void) | null

  private constructor(
    jobId: string,
    names: StoreNames,
    directoryName: string,
    directory: FileSystemDirectoryHandle,
    releaseClaim: (() => void) | null,
  ) {
    this.jobId = jobId
    this.names = names
    this.directoryName = directoryName
    this.directory = directory
    this.releaseClaim = releaseClaim
  }

  /**
   * Claims the directory, then creates it — in that order (VH-58).
   *
   * Creating first left a window between the entry appearing under the jobs
   * root and the lock protecting it, and another tab's boot sweep enumerating
   * that root during the window would find a real, unclaimed, brand-new
   * directory and delete it. The lock costs nothing to take early, so there is
   * no reason for the window to exist.
   */
  static async open(jobId: string, names: StoreNames): Promise<OpfsWorkspace> {
    const directoryName = directoryFor(jobId)
    const releaseClaim = await claimDirectory(names, directoryName)
    try {
      const root = await jobsRoot(names)
      const directory = await root.getDirectoryHandle(directoryName, { create: true })
      log.debug('opfs', 'workspace opened', { jobId, directoryName })
      return new OpfsWorkspace(jobId, names, directoryName, directory, releaseClaim)
    } catch (cause) {
      // The claim outlives this call only when a workspace exists to release
      // it. Failing to create the directory would otherwise hold the lock for
      // the lifetime of the context.
      releaseClaim?.()
      throw cause
    }
  }

  /** Creates a file in this job's directory and a target that streams into it. */
  async createFile(name: string): Promise<OpfsOutputFile> {
    if (this.disposed) throw new Error('Workspace has already been disposed')

    const fileHandle = await this.directory.getFileHandle(name, { create: true })

    // Asked for here, called on the handle itself below: it is a method.
    const syncFileHandle = fileHandle as FileSystemFileHandle & MaybeSyncFileHandle

    if (typeof syncFileHandle.createSyncAccessHandle !== 'function') {
      // Main thread. `createWritable()` already speaks the shape StreamTarget
      // wants — positioned writes — so no adapter is needed, only the slower
      // staging behaviour.
      const writable = await fileHandle.createWritable()

      // Not closed by `finish`. `StreamTarget` takes a writer on the stream,
      // which locks it, and closes it itself during `finalize()`. Closing it
      // again from this side throws on a locked stream — the sync-handle path
      // below differs only because the handle is ours rather than the target's.
      //
      // It IS closed by `dispose`, though. On the cancel path `finalize` never
      // runs, so nothing else would release it, and the directory could not
      // then be removed.
      const release = async (): Promise<void> => {
        try {
          await writable.abort()
        } catch {
          // Already closed or locked by a writer that is itself gone.
        }
      }
      this.releases.add(release)

      const finish = async (): Promise<File> => {
        this.releases.delete(release)
        return fileHandle.getFile()
      }
      return {
        // No adapter: `FileSystemWritableFileStream` already accepts the
        // positioned-write chunks StreamTarget produces.
        target: new StreamTarget(writable, { chunked: true }),
        finish,
      }
    }

    const handle = await syncFileHandle.createSyncAccessHandle()
    handle.truncate(0)
    this.openHandles.add(handle)

    let closed = false
    const closeHandle = (): void => {
      if (closed) return
      closed = true
      try {
        handle.flush()
      } finally {
        handle.close()
        this.openHandles.delete(handle)
      }
    }

    const writable = new WritableStream<StreamTargetChunk>({
      write: (chunk) => {
        handle.write(chunk.data, { at: chunk.position })
      },
      close: closeHandle,
      abort: closeHandle,
    })

    return {
      target: new StreamTarget(writable, { chunked: true }),
      finish: async () => {
        closeHandle()
        return fileHandle.getFile()
      },
    }
  }

  /**
   * Removes one finished file from this job's directory: the first file once
   * a remade one has replaced it (VH-255), so a retained job holds one. Its
   * handle was closed by `finish`, which is what lets it go.
   */
  async removeFile(name: string): Promise<void> {
    if (this.disposed) return
    await this.directory.removeEntry(name)
  }

  /**
   * Releases every handle and removes this job's directory.
   *
   * Safe to call more than once, and safe to call on the cancel path — which
   * is the path that matters, because an open handle blocks deletion and a
   * half-written file left in OPFS is exactly what acceptance criterion 8
   * forbids.
   */
  async dispose(): Promise<void> {
    if (this.disposed) return
    this.disposed = true

    for (const handle of this.openHandles) {
      try {
        handle.close()
      } catch {
        // Already closed. Nothing to recover.
      }
    }
    this.openHandles.clear()

    for (const release of this.releases) await release()
    this.releases.clear()

    try {
      const root = await jobsRoot(this.names)
      await root.removeEntry(this.directoryName, { recursive: true })
      log.debug('opfs', 'workspace disposed', { jobId: this.jobId })
    } catch (cause) {
      log.warn('opfs', 'could not remove workspace', {
        jobId: this.jobId,
        reason: cause instanceof Error ? cause.message : String(cause),
      })
    } finally {
      // Last, and unconditionally: while this is held, every other tab's sweep
      // treats the directory as live. Releasing before the removal would open
      // a window where a sweep could race the removal for the same entry.
      this.releaseClaim?.()
      this.releaseClaim = null
    }
  }
}
