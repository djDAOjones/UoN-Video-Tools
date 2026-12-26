/**
 * The HEVC frames an encode never sees (VH-270).
 *
 * A picture can start at a key frame in the middle of a stream, and the frames
 * stored just after it may then need one the file has not got (RASL frames).
 * Mediabunny drops them there, each until the first of another kind, since
 * browsers part on what to do with them (1.55.2, `media-sink.ts`). It exports
 * no test for them, so this reads what it reads: each unit's type.
 */

/** `RASL_N` and `RASL_R` in the HEVC standard's table of unit types. */
const DROPPED_TYPES: readonly number[] = [8, 9]
/** Where an `hvcC` says how many bytes give a unit's length, in its last two bits, less one. */
const LENGTH_SIZE_AT = 21

const isDropped = (header: number | undefined): boolean =>
  header !== undefined && DROPPED_TYPES.includes((header >> 1) & 0x3f)

/**
 * Whether a packet holds such a frame.
 *
 * @param description - The track's `hvcC`, or `null` where it has none: its
 *   units are then told apart by start codes, not by lengths.
 */
export function holdsDroppedHevcFrame(data: Uint8Array, description: Uint8Array | null): boolean {
  if (description === null) {
    for (let at = 0; at + 3 < data.length; at++) {
      if (data[at] === 0 && data[at + 1] === 0 && data[at + 2] === 1 && isDropped(data[at + 3])) return true
    }
    return false
  }
  const lengthSize = ((description[LENGTH_SIZE_AT] ?? 0) & 0b11) + 1
  let at = 0
  while (at + lengthSize < data.length) {
    let length = 0
    for (const byte of data.subarray(at, at + lengthSize)) length = length * 256 + byte
    at += lengthSize
    if (isDropped(data[at])) return true
    at += length
  }
  return false
}
