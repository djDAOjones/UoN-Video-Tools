import type { KeptRange } from './kept-range'

/** A track that stopped short: where, and where it should have reached, in source seconds. */
export interface Shortfall {
  readonly stopsAtSeconds: number
  readonly endSeconds: number
}

/** What a finished job's decode found short of the file's index (VH-139). */
export interface EndedEarly {
  /** The picture's shortfall, or `null` when it reached its declared end. */
  readonly picture: Shortfall | null
  /** The sound's, or `null` when it reached its end or the file has none. */
  readonly sound: Shortfall | null
  /**
   * The part of the source the file actually carries — from the kept start to
   * where the later track stopped — when that is short of the part kept;
   * otherwise `null`, and the record's part stands as it was asked for.
   */
  readonly made: KeptRange | null
}
