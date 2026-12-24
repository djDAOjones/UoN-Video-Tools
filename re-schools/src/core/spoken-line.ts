/** What the page's one spoken line says, and the words each of its sources had when it was last worked out. */
export interface SpokenLine {
  /** Each source's words, empty where it has nothing to say. */
  readonly sources: readonly string[]
  /** The sources the line speaks for now, by their place. */
  readonly speaking: readonly number[]
  readonly says: string
}

/** A line with nothing to say yet. */
export const SILENT: SpokenLine = { sources: [], speaking: [], says: '' }

/**
 * The line after its sources' words may have changed (UVT-26): it says what is new and nothing already said. Words that
 * change together are said together, in the sources' order; a source that falls silent takes the line with it, since
 * what is left has been read out before.
 *
 * @returns the same line where no source has changed, so a caller can tell.
 */
export function nextSpokenLine(line: SpokenLine, sources: readonly string[]): SpokenLine {
  const was = (at: number): string => line.sources[at] ?? ''
  if (sources.every((words, at) => words === was(at))) return line
  const changed = sources.flatMap((words, at) => (words !== '' && words !== was(at) ? [at] : []))
  if (changed.length > 0)
    return { sources, speaking: changed, says: changed.map((at) => sources[at]).join(' ') }
  const isWhole = line.speaking.every((at) => sources[at] !== '')
  return isWhole ? { ...line, sources } : { sources, speaking: [], says: '' }
}
