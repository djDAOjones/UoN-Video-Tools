#!/usr/bin/env node
// The media placeholders: every file in the tool's media folder that the
// public repository must not carry (the project's illustrations, the partners'
// logos and the licensed music) is made here again as a plain stand-in at the
// same path, so the repository tracks these and the real files are swapped in
// from a folder on the owner's disk. Nothing here comes from the real files.
//
// The pictures are drawn into memory and written as PNGs by hand; the logo for
// Birmingham is a small SVG; the two stings are original chimes synthesised as
// 16-bit mono WAVs. Only Node's own modules are used, so it runs anywhere the
// tool builds.
//
// Run it as `node re-schools/scripts/media-placeholders.mjs [outDir]`; with no
// folder it writes into `re-schools/public/media` and pins each file it drew,
// by its SHA-256, in `scripts/media-manifest.json`, which the gate's media
// check holds the published folder to. Importing it writes nothing.
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { crc32, deflateSync, inflateSync } from 'node:zlib'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------

/** @typedef {[number, number, number]} Rgb */

/** @type {Rgb} */
const NAVY = [0x10, 0x26, 0x3b]
/** @type {Rgb} */
const MID_BLUE = [0x5d, 0xb4, 0xe1]
/** @type {Rgb} */
const WHITE = [0xff, 0xff, 0xff]

/**
 * Six soft colours for the illustrations, each light enough for navy text on
 * top and distinct from the pale-blue panel they sit on.
 * @type {Rgb[]}
 */
const PALETTE = [
  [0xa8, 0xc3, 0xa0], // sage
  [0xe6, 0xcf, 0x9a], // sand
  [0xe3, 0xa8, 0x8f], // soft terracotta
  [0xb9, 0xb0, 0xd9], // lavender
  [0x8f, 0xc7, 0xc0], // soft teal
  [0xdb, 0xa5, 0xb5], // dusty rose
]

const OPAQUE = 255 // full alpha
const SECOND_SHAPE_ALPHA = 230 // the second shape lets the first show through a little where they overlap

// ---------------------------------------------------------------------------
// The 5×7 bitmap font
// ---------------------------------------------------------------------------

const GLYPH_COLUMNS = 5 // font pixels across one glyph
const GLYPH_ROWS = 7 // font pixels down one glyph
const GLYPH_ADVANCE = 6 // a glyph and the one-pixel gap after it
const LEFTMOST_BIT = 0x10 // the bit for a row's first column

/**
 * Each glyph is seven rows, top first; each row's five low bits are its
 * columns, the leftmost the highest bit.
 * @type {Record<string, number[]>}
 */
const FONT = {
  ' ': [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1c, 0x12, 0x11, 0x11, 0x11, 0x12, 0x1c],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x11, 0x19, 0x15, 0x13, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x15, 0x0a],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x11, 0x0a, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  0: [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  1: [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  2: [0x0e, 0x11, 0x01, 0x02, 0x04, 0x08, 0x1f],
  3: [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  4: [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  5: [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  6: [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  7: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  8: [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  9: [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

const CHANNELS = 4 // red, green, blue, alpha
const SUB = 4 // samples per side of a pixel when an edge crosses it
const SUB_UNITS = 2 * SUB // a pixel's side in the sampling grid: samples sit on odd units
const SAMPLES = SUB * SUB // samples per edge pixel
const EDGE_BAND = 0.75 // a pixel centre nearer an edge than this (just over half a diagonal) is sampled

/**
 * A picture in memory: straight (not premultiplied) RGBA, row by row.
 */
class Canvas {
  /**
   * @param {number} width
   * @param {number} height
   */
  constructor(width, height) {
    this.width = width
    this.height = height
    this.rgba = Buffer.alloc(width * height * CHANNELS) // all transparent
  }

  /**
   * Lays one colour over a pixel ("over" compositing in straight alpha), in
   * whole numbers so every machine gets the same bytes.
   * @param {number} x
   * @param {number} y
   * @param {Rgb} colour
   * @param {number} alpha 0 to 255
   */
  blend(x, y, colour, alpha) {
    if (alpha <= 0) return
    const i = (y * this.width + x) * CHANNELS
    const under = this.rgba[i + 3]
    if (alpha >= OPAQUE || under === 0) {
      this.rgba[i] = colour[0]
      this.rgba[i + 1] = colour[1]
      this.rgba[i + 2] = colour[2]
      this.rgba[i + 3] = Math.min(alpha, OPAQUE)
      return
    }
    const top = alpha * OPAQUE // the new colour's weight, scaled by 255
    const rest = under * (OPAQUE - alpha) // the old colour's weight, scaled by 255
    const total = top + rest
    for (let c = 0; c < 3; c += 1) {
      this.rgba[i + c] = Math.round((colour[c] * top + this.rgba[i + c] * rest) / total)
    }
    this.rgba[i + 3] = Math.round(total / OPAQUE)
  }

  /**
   * Fills a pixel-aligned rectangle with one opaque colour.
   * @param {number} x0 left, inclusive
   * @param {number} y0 top, inclusive
   * @param {number} x1 right, exclusive
   * @param {number} y1 bottom, exclusive
   * @param {Rgb} colour
   */
  fillRect(x0, y0, x1, y1, colour) {
    for (let y = Math.max(0, y0); y < Math.min(this.height, y1); y += 1) {
      for (let x = Math.max(0, x0); x < Math.min(this.width, x1); x += 1) this.blend(x, y, colour, OPAQUE)
    }
  }

  /**
   * Fills a shape: pixels well inside are filled outright, pixels an edge
   * crosses get their cover from a 4×4 grid of samples, the rest are left.
   * @param {Shape} shape
   * @param {Rgb} colour
   * @param {number} alpha 0 to 255
   */
  fillShape(shape, colour, alpha = OPAQUE) {
    const { x0, y0, x1, y1 } = shape.bounds
    for (let y = Math.max(0, y0); y < Math.min(this.height, y1); y += 1) {
      for (let x = Math.max(0, x0); x < Math.min(this.width, x1); x += 1) {
        const d = shape.distance(x + 0.5, y + 0.5)
        if (d >= EDGE_BAND) continue
        if (d <= -EDGE_BAND) {
          this.blend(x, y, colour, alpha)
          continue
        }
        let inside = 0
        for (let j = 0; j < SUB; j += 1) {
          for (let i = 0; i < SUB; i += 1) {
            if (shape.inside(x * SUB_UNITS + 2 * i + 1, y * SUB_UNITS + 2 * j + 1)) inside += 1
          }
        }
        this.blend(x, y, colour, Math.round((alpha * inside) / SAMPLES))
      }
    }
  }

  /**
   * Draws text in the bitmap font, each font pixel a square `scale` wide,
   * centred across the picture with its top at `top`.
   * @param {string} text capitals, digits and spaces
   * @param {number} top
   * @param {number} scale a whole number
   * @param {Rgb} colour
   */
  drawText(text, top, scale, colour) {
    const left = Math.floor((this.width - textWidth(text, scale)) / 2)
    ;[...text].forEach((char, n) => {
      const glyph = FONT[char]
      if (!glyph) throw new Error(`media-placeholders: no glyph for ${JSON.stringify(char)}`)
      const glyphLeft = left + n * GLYPH_ADVANCE * scale
      glyph.forEach((bits, row) => {
        for (let col = 0; col < GLYPH_COLUMNS; col += 1) {
          if (!(bits & (LEFTMOST_BIT >> col))) continue
          const x = glyphLeft + col * scale
          const y = top + row * scale
          this.fillRect(x, y, x + scale, y + scale, colour)
        }
      })
    })
  }

  /**
   * A copy `factor` times smaller each way, each pixel the average of a block
   * (colour weighted by alpha, so transparent pixels add no colour).
   * @param {number} factor a whole number that divides both sides
   * @returns {Canvas}
   */
  shrink(factor) {
    const out = new Canvas(this.width / factor, this.height / factor)
    const block = factor * factor
    for (let y = 0; y < out.height; y += 1) {
      for (let x = 0; x < out.width; x += 1) {
        let a = 0
        const sums = [0, 0, 0]
        for (let j = 0; j < factor; j += 1) {
          for (let i = 0; i < factor; i += 1) {
            const k = ((y * factor + j) * this.width + x * factor + i) * CHANNELS
            const alpha = this.rgba[k + 3]
            a += alpha
            for (let c = 0; c < 3; c += 1) sums[c] += this.rgba[k + c] * alpha
          }
        }
        const o = (y * out.width + x) * CHANNELS
        if (a === 0) continue
        for (let c = 0; c < 3; c += 1) out.rgba[o + c] = Math.round(sums[c] / a)
        out.rgba[o + 3] = Math.round(a / block)
      }
    }
    return out
  }
}

/**
 * @typedef {object} Shape
 * @property {{ x0: number, y0: number, x1: number, y1: number }} bounds the pixels it may touch
 * @property {(px: number, py: number) => number} distance signed distance from a point to the edge, negative inside
 * @property {(sx: number, sy: number) => boolean} inside whether a sample point, in eighths of a pixel, is inside
 */

/**
 * How wide a line of text is in pixels at a given scale.
 * @param {string} text
 * @param {number} scale
 * @returns {number}
 */
function textWidth(text, scale) {
  return (text.length * GLYPH_ADVANCE - 1) * scale
}

/**
 * A circle on whole-pixel centre and radius.
 * @param {number} cx
 * @param {number} cy
 * @param {number} r
 * @returns {Shape}
 */
function circle(cx, cy, r) {
  const scx = cx * SUB_UNITS
  const scy = cy * SUB_UNITS
  const sr2 = (r * SUB_UNITS) ** 2
  return {
    bounds: { x0: cx - r - 1, y0: cy - r - 1, x1: cx + r + 1, y1: cy + r + 1 },
    distance: (px, py) => Math.hypot(px - cx, py - cy) - r,
    inside: (sx, sy) => (sx - scx) ** 2 + (sy - scy) ** 2 <= sr2,
  }
}

/**
 * A rectangle with rounded corners, on whole pixels.
 * @param {number} x0 left
 * @param {number} y0 top
 * @param {number} x1 right
 * @param {number} y1 bottom
 * @param {number} r corner radius
 * @returns {Shape}
 */
function roundRect(x0, y0, x1, y1, r) {
  const cx = (x0 + x1) / 2
  const cy = (y0 + y1) / 2
  const innerHalfW = (x1 - x0) / 2 - r
  const innerHalfH = (y1 - y0) / 2 - r
  const [sx0, sy0, sx1, sy1, sr] = [x0 + r, y0 + r, x1 - r, y1 - r, r].map((v) => v * SUB_UNITS)
  return {
    bounds: { x0: x0 - 1, y0: y0 - 1, x1: x1 + 1, y1: y1 + 1 },
    distance: (px, py) => {
      const qx = Math.abs(px - cx) - innerHalfW
      const qy = Math.abs(py - cy) - innerHalfH
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
    },
    inside: (sx, sy) => {
      const dx = Math.max(sx0 - sx, 0, sx - sx1)
      const dy = Math.max(sy0 - sy, 0, sy - sy1)
      return dx * dx + dy * dy <= sr * sr
    },
  }
}

/**
 * The outline of a rounded rectangle: the band between it and the same
 * rectangle drawn `stroke` pixels inside it.
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @param {number} r outer corner radius
 * @param {number} stroke
 * @returns {Shape}
 */
function roundRectOutline(x0, y0, x1, y1, r, stroke) {
  const outer = roundRect(x0, y0, x1, y1, r)
  const inner = roundRect(x0 + stroke, y0 + stroke, x1 - stroke, y1 - stroke, r - stroke)
  return {
    bounds: outer.bounds,
    distance: (px, py) => Math.max(outer.distance(px, py), -inner.distance(px, py)),
    inside: (sx, sy) => outer.inside(sx, sy) && !inner.inside(sx, sy),
  }
}

// ---------------------------------------------------------------------------
// The pictures
// ---------------------------------------------------------------------------

const ILLUSTRATION_COUNT = 14 // ill-01 to ill-14
const ILLUSTRATION_SIZE = 1200 // pixels each way
const THUMB_FACTOR = 4 // thumbnails are a quarter the size each way
const BIG_RADIUS = 340 // the large circle
const SMALL_HALF = 180 // half the second shape's width
const SMALL_CORNER = 56 // the second shape's corner radius, when it is a square
const NUMBER_SCALE = 40 // the picture's number: 280 px tall, two digits 440 px wide
const LABEL_SCALE = 8 // the word PLACEHOLDER beneath it: 56 px tall, 520 px wide
const NUMBER_GAP = 48 // between the number and the word

/**
 * Where the two shapes sit, cycled by number; with six colours and two kinds of
 * second shape, every one of the fourteen comes out different. Every shape
 * stays at least 80 px inside the edge.
 * @type {{ big: [number, number], small: [number, number] }[]}
 */
const LAYOUTS = [
  { big: [500, 520], small: [800, 780] },
  { big: [700, 500], small: [380, 800] },
  { big: [600, 460], small: [600, 850] },
  { big: [520, 680], small: [820, 380] },
  { big: [680, 680], small: [380, 380] },
  { big: [600, 620], small: [860, 600] },
  { big: [600, 600], small: [340, 600] },
]
const SECOND_COLOUR_OFFSET = 3 // the second shape takes the palette colour three on from the first

/**
 * Draws illustration `n` (1 to 14) at full size.
 * @param {number} n
 * @returns {Canvas}
 */
function illustration(n) {
  const canvas = new Canvas(ILLUSTRATION_SIZE, ILLUSTRATION_SIZE)
  const layout = LAYOUTS[(n - 1) % LAYOUTS.length]
  const first = PALETTE[(n - 1) % PALETTE.length]
  const second = PALETTE[(n - 1 + SECOND_COLOUR_OFFSET) % PALETTE.length]
  canvas.fillShape(circle(layout.big[0], layout.big[1], BIG_RADIUS), first)
  const [sx, sy] = layout.small
  const small = n % 2 === 1
    ? roundRect(sx - SMALL_HALF, sy - SMALL_HALF, sx + SMALL_HALF, sy + SMALL_HALF, SMALL_CORNER)
    : circle(sx, sy, SMALL_HALF)
  canvas.fillShape(small, second, SECOND_SHAPE_ALPHA)
  const blockHeight = GLYPH_ROWS * (NUMBER_SCALE + LABEL_SCALE) + NUMBER_GAP
  const top = Math.floor((ILLUSTRATION_SIZE - blockHeight) / 2)
  canvas.drawText(String(n), top, NUMBER_SCALE, NAVY)
  canvas.drawText('PLACEHOLDER', top + GLYPH_ROWS * NUMBER_SCALE + NUMBER_GAP, LABEL_SCALE, NAVY)
  return canvas
}

const LOGO_WIDTH = 1200 // every logo's width
const PROJECT_LOGO_HEIGHT = 480 // the project's logo
const PARTNER_LOGO_HEIGHT = 400 // the partners' logos
const LOGO_INSET = 20 // the logo's rectangle stands this far inside the picture
const LOGO_CORNER = 40 // its corner radius
const LOGO_STROKE = 10 // the outline's width
const LOGO_TEXT_ROOM = 1080 // the widest a line of logo text may be, inside the outline with room to spare
const LOGO_MAX_SCALE = 12 // the largest scale for a logo's main line
const LOGO_LABEL_SCALE = 5 // the smaller line beneath it
const LOGO_GAP = 36 // between the two lines

/**
 * Draws a logo: a rounded rectangle (filled or outlined) with a main line of
 * text and a smaller one beneath, the pair centred both ways.
 * @param {{ height: number, main: string, label: string, filled: boolean }} spec
 * @returns {Canvas}
 */
function logo({ height, main, label, filled }) {
  const canvas = new Canvas(LOGO_WIDTH, height)
  const [x0, y0, x1, y1] = [LOGO_INSET, LOGO_INSET, LOGO_WIDTH - LOGO_INSET, height - LOGO_INSET]
  if (filled) canvas.fillShape(roundRect(x0, y0, x1, y1, LOGO_CORNER), MID_BLUE)
  else canvas.fillShape(roundRectOutline(x0, y0, x1, y1, LOGO_CORNER, LOGO_STROKE), NAVY)
  const ink = filled ? WHITE : NAVY
  const scale = Math.min(LOGO_MAX_SCALE, Math.floor(LOGO_TEXT_ROOM / textWidth(main, 1)))
  const blockHeight = GLYPH_ROWS * (scale + LOGO_LABEL_SCALE) + LOGO_GAP
  const top = Math.floor((height - blockHeight) / 2)
  canvas.drawText(main, top, scale, ink)
  canvas.drawText(label, top + GLYPH_ROWS * scale + LOGO_GAP, LOGO_LABEL_SCALE, ink)
  return canvas
}

/** The University of Birmingham's placeholder, written as SVG to match the outlined PNG logos. */
const BIRMINGHAM_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="400" viewBox="0 0 1200 400" role="img" aria-label="University of Birmingham logo placeholder">
  <rect x="25" y="25" width="1150" height="350" rx="35" ry="35" fill="none" stroke="#10263b" stroke-width="10"/>
  <text x="600" y="210" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="60" font-weight="bold" fill="#10263b">UNIVERSITY OF BIRMINGHAM</text>
  <text x="600" y="280" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="32" fill="#10263b">LOGO PLACEHOLDER</text>
</svg>
`

// ---------------------------------------------------------------------------
// PNG
// ---------------------------------------------------------------------------

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const BIT_DEPTH = 8 // bits per channel
const COLOUR_TYPE_RGBA = 6 // PNG's colour type for RGBA
const IHDR_LENGTH = 13 // the header chunk's data length
const FILTER_NONE = 0 // each scanline's filter byte
const DEFLATE_LEVEL = 9 // smallest files; the pictures are mostly flat colour

/**
 * One PNG chunk: length, type, data and the CRC-32 of type and data.
 * @param {string} type four letters
 * @param {Buffer} data
 * @returns {Buffer}
 */
function chunk(type, data) {
  const head = Buffer.alloc(8) // length and type
  head.writeUInt32BE(data.length, 0)
  head.write(type, 4, 'latin1')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0)
  return Buffer.concat([head, data, crc])
}

/**
 * Encodes a canvas as an 8-bit RGBA PNG, every scanline unfiltered.
 * @param {Canvas} canvas
 * @returns {Buffer}
 */
function encodePng(canvas) {
  const { width, height, rgba } = canvas
  const header = Buffer.alloc(IHDR_LENGTH)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = BIT_DEPTH
  header[9] = COLOUR_TYPE_RGBA
  // bytes 10 to 12 stay 0: deflate compression, adaptive filtering, no interlace
  const stride = width * CHANNELS
  const raw = Buffer.alloc(height * (stride + 1))
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = FILTER_NONE
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  return Buffer.concat([
    PNG_SIGNATURE,
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: DEFLATE_LEVEL })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/**
 * Decodes a PNG as this script writes them: 8-bit RGBA, not interlaced, every
 * scanline unfiltered, every chunk's CRC right. A checker compares the pixels
 * this returns rather than the compressed bytes, which zlib may write
 * differently from one Node version to the next.
 * @param {Buffer} buffer
 * @returns {{ width: number, height: number, rgba: Buffer }}
 * @throws {Error} for anything else
 */
export function decodePng(buffer) {
  const fail = (/** @type {string} */ why) => new Error(`decodePng: ${why}`)
  if (buffer.length < PNG_SIGNATURE.length || !buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
    throw fail('not a PNG signature')
  }
  let offset = PNG_SIGNATURE.length
  /** @type {{ width: number, height: number } | null} */
  let size = null
  /** @type {Buffer[]} */
  const idat = []
  let ended = false
  while (!ended) {
    if (offset + 12 > buffer.length) throw fail('the file ends inside a chunk') // 12: length, type and CRC
    const length = buffer.readUInt32BE(offset)
    const type = buffer.toString('latin1', offset + 4, offset + 8)
    const end = offset + 8 + length
    if (end + 4 > buffer.length) throw fail(`chunk ${type} runs past the end`)
    const data = buffer.subarray(offset + 8, end)
    if (crc32(buffer.subarray(offset + 4, end)) !== buffer.readUInt32BE(end)) throw fail(`chunk ${type} has a bad CRC`)
    if (type === 'IHDR') {
      if (length !== IHDR_LENGTH) throw fail('IHDR is the wrong length')
      if (data[8] !== BIT_DEPTH || data[9] !== COLOUR_TYPE_RGBA) throw fail('not 8-bit RGBA')
      if (data[10] !== 0 || data[11] !== 0 || data[12] !== 0) throw fail('unknown compression, filter method or interlacing')
      size = { width: data.readUInt32BE(0), height: data.readUInt32BE(4) }
    } else if (type === 'IDAT') {
      idat.push(data)
    } else if (type === 'IEND') {
      ended = true
    }
    offset = end + 4
  }
  if (!size) throw fail('no IHDR')
  const { width, height } = size
  const stride = width * CHANNELS
  const raw = inflateSync(Buffer.concat(idat))
  if (raw.length !== height * (stride + 1)) throw fail('the image data is the wrong size')
  const rgba = Buffer.alloc(height * stride)
  for (let y = 0; y < height; y += 1) {
    const at = y * (stride + 1)
    if (raw[at] !== FILTER_NONE) throw fail(`scanline ${y} is filtered`)
    raw.copy(rgba, y * stride, at + 1, at + 1 + stride)
  }
  return { width, height, rgba }
}

// ---------------------------------------------------------------------------
// The stings
// ---------------------------------------------------------------------------

const SAMPLE_RATE = 48000 // samples a second
const MS_PER_SECOND = 1000
const BYTES_PER_SAMPLE = 2 // 16-bit
const WAV_HEADER_LENGTH = 44 // RIFF, fmt and data headers
const FMT_LENGTH = 16 // the fmt chunk's data length for plain PCM
const FORMAT_PCM = 1 // WAV's format code for integer PCM
const BITS_PER_SAMPLE = 16
const FULL_SCALE = 32767 // the largest 16-bit sample
const PEAK_DBFS = -9 // the loudest moment, in decibels below full scale
const ATTACK_SECONDS = 0.01 // each note rises over 10 ms
const SECOND_HARMONIC = 0.22 // a little brightness an octave up
const THIRD_HARMONIC = 0.06 // and a trace a twelfth up
const A4_MIDI = 69 // MIDI note number of A4
const A4_HZ = 440 // its pitch
const SEMITONES = 12 // per octave

/**
 * @typedef {object} Note
 * @property {number} midi the pitch as a MIDI note number
 * @property {number} start seconds from the beginning
 * @property {number} decay seconds for the note to fall to about a third
 * @property {number} level its loudness before the whole is scaled
 */

/**
 * The opening chime: C5, E5 and G5 rising, then C6 held. Original tones.
 * @type {{ ms: number, fadeFrom: number, notes: Note[] }}
 */
const OPENING = {
  ms: 5400,
  fadeFrom: 3.4, // seconds: the whole fades to silence after this
  notes: [
    { midi: 72, start: 0, decay: 0.7, level: 0.8 },
    { midi: 76, start: 0.42, decay: 0.7, level: 0.8 },
    { midi: 79, start: 0.84, decay: 0.8, level: 0.8 },
    { midi: 84, start: 1.3, decay: 1.5, level: 0.9 },
  ],
}

/**
 * The closing chime: C6, G5 and E5 falling, resolving to a held C5 with a soft
 * G4 beneath it. Original tones.
 * @type {{ ms: number, fadeFrom: number, notes: Note[] }}
 */
const CLOSING = {
  ms: 6200,
  fadeFrom: 3.8, // seconds
  notes: [
    { midi: 84, start: 0, decay: 0.7, level: 0.75 },
    { midi: 79, start: 0.48, decay: 0.7, level: 0.8 },
    { midi: 76, start: 0.96, decay: 0.8, level: 0.8 },
    { midi: 72, start: 1.5, decay: 1.9, level: 0.9 },
    { midi: 67, start: 1.5, decay: 1.9, level: 0.35 },
  ],
}

/**
 * Synthesises a chime as 16-bit samples peaking at −9 dBFS. `Math.sin` and
 * `Math.exp` may differ in the last bit between machines, so a sample may
 * differ by one after rounding: the checker compares samples with a
 * tolerance of 1.
 * @param {{ ms: number, fadeFrom: number, notes: Note[] }} chime
 * @returns {Int16Array}
 */
function synthesise({ ms, fadeFrom, notes }) {
  const count = (ms * SAMPLE_RATE) / MS_PER_SECOND
  const mix = new Float64Array(count)
  for (const note of notes) {
    const hz = A4_HZ * 2 ** ((note.midi - A4_MIDI) / SEMITONES)
    const first = Math.round(note.start * SAMPLE_RATE)
    for (let i = first; i < count; i += 1) {
      const t = (i - first) / SAMPLE_RATE
      const rise = Math.min(1, t / ATTACK_SECONDS)
      const phase = 2 * Math.PI * hz * t
      const tone = Math.sin(phase) * Math.exp(-t / note.decay)
        + SECOND_HARMONIC * Math.sin(2 * phase) * Math.exp((-2 * t) / note.decay)
        + THIRD_HARMONIC * Math.sin(3 * phase) * Math.exp((-3 * t) / note.decay)
      mix[i] += note.level * rise * tone
    }
  }
  const last = (count - 1) / SAMPLE_RATE
  let peak = 0
  for (let i = 0; i < count; i += 1) {
    const t = i / SAMPLE_RATE
    if (t > fadeFrom) mix[i] *= 0.5 * (1 + Math.cos((Math.PI * (t - fadeFrom)) / (last - fadeFrom))) // a half-cosine to silence at the last sample
    peak = Math.max(peak, Math.abs(mix[i]))
  }
  const gain = (FULL_SCALE * 10 ** (PEAK_DBFS / 20)) / peak // 20: decibels of amplitude
  const samples = new Int16Array(count)
  for (let i = 0; i < count; i += 1) samples[i] = Math.round(mix[i] * gain)
  return samples
}

/**
 * Encodes mono 16-bit samples as a PCM WAV.
 * @param {Int16Array} samples
 * @returns {Buffer}
 */
function encodeWav(samples) {
  const dataLength = samples.length * BYTES_PER_SAMPLE
  const out = Buffer.alloc(WAV_HEADER_LENGTH + dataLength)
  out.write('RIFF', 0, 'latin1')
  out.writeUInt32LE(WAV_HEADER_LENGTH - 8 + dataLength, 4) // 8: the RIFF header itself
  out.write('WAVE', 8, 'latin1')
  out.write('fmt ', 12, 'latin1')
  out.writeUInt32LE(FMT_LENGTH, 16)
  out.writeUInt16LE(FORMAT_PCM, 20)
  out.writeUInt16LE(1, 22) // one channel
  out.writeUInt32LE(SAMPLE_RATE, 24)
  out.writeUInt32LE(SAMPLE_RATE * BYTES_PER_SAMPLE, 28) // bytes a second
  out.writeUInt16LE(BYTES_PER_SAMPLE, 32) // bytes per frame
  out.writeUInt16LE(BITS_PER_SAMPLE, 34)
  out.write('data', 36, 'latin1')
  out.writeUInt32LE(dataLength, 40)
  samples.forEach((s, i) => out.writeInt16LE(s, WAV_HEADER_LENGTH + i * BYTES_PER_SAMPLE))
  return out
}

/**
 * Decodes a 16-bit PCM WAV as this script writes them (other chunks before
 * the data are stepped over).
 * @param {Buffer} buffer
 * @returns {{ sampleRate: number, channels: number, samples: Int16Array }}
 * @throws {Error} for anything else
 */
export function decodeWav(buffer) {
  const fail = (/** @type {string} */ why) => new Error(`decodeWav: ${why}`)
  if (buffer.length < 12 || buffer.toString('latin1', 0, 4) !== 'RIFF' || buffer.toString('latin1', 8, 12) !== 'WAVE') {
    throw fail('not a RIFF WAVE file')
  }
  let offset = 12 // past RIFF, its length and WAVE
  /** @type {{ sampleRate: number, channels: number } | null} */
  let format = null
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('latin1', offset, offset + 4)
    const length = buffer.readUInt32LE(offset + 4)
    const start = offset + 8
    if (start + length > buffer.length) throw fail(`chunk ${id} runs past the end`)
    if (id === 'fmt ') {
      if (length < FMT_LENGTH) throw fail('fmt is too short')
      if (buffer.readUInt16LE(start) !== FORMAT_PCM) throw fail('not integer PCM')
      if (buffer.readUInt16LE(start + 14) !== BITS_PER_SAMPLE) throw fail('not 16-bit')
      format = { channels: buffer.readUInt16LE(start + 2), sampleRate: buffer.readUInt32LE(start + 4) }
    } else if (id === 'data') {
      if (!format) throw fail('data before fmt')
      if (length % BYTES_PER_SAMPLE !== 0) throw fail('data is an odd number of bytes')
      const samples = new Int16Array(length / BYTES_PER_SAMPLE)
      for (let i = 0; i < samples.length; i += 1) samples[i] = buffer.readInt16LE(start + i * BYTES_PER_SAMPLE)
      return { ...format, samples }
    }
    offset = start + length + (length % 2) // chunks are padded to an even length
  }
  throw fail('no data chunk')
}

// ---------------------------------------------------------------------------
// The set
// ---------------------------------------------------------------------------

/** The outlined partner logos drawn as PNGs: file name, then its main line. */
const PARTNER_LOGOS = [
  ['aston', 'ASTON UNIVERSITY'],
  ['culham-st-gabriels', 'CULHAM ST GABRIELS TRUST'],
]

/** Illustration file names, ill-01 to ill-14. */
const ILLUSTRATION_NAMES = Array.from({ length: ILLUSTRATION_COUNT }, (_, i) => `ill-${String(i + 1).padStart(2, '0')}.png`)

/**
 * Every placeholder's path relative to the media folder, forward slashes,
 * sorted: 37 in all.
 * @type {readonly string[]}
 */
export const PLACEHOLDER_PATHS = Object.freeze([
  ...ILLUSTRATION_NAMES.map((name) => `illustrations/${name}`),
  ...ILLUSTRATION_NAMES.map((name) => `thumbs/${name}`),
  'logos/project.png',
  ...PARTNER_LOGOS.map(([name]) => `logos/${name}.png`),
  'logos/birmingham.svg',
  'music/sting-opening.wav',
  'music/sting-closing.wav',
].sort())

/**
 * Makes every placeholder afresh. The pixels and samples are the same on every
 * call and every machine (the stings to within one in a sample); the PNGs'
 * compressed bytes depend on the zlib Node ships.
 * @returns {Map<string, Buffer>} each file's bytes, keyed by its path relative to the media folder, in the order of `PLACEHOLDER_PATHS`
 */
export function placeholderFiles() {
  /** @type {Record<string, Buffer>} */
  const made = {}
  ILLUSTRATION_NAMES.forEach((name, i) => {
    const big = illustration(i + 1)
    made[`illustrations/${name}`] = encodePng(big)
    made[`thumbs/${name}`] = encodePng(big.shrink(THUMB_FACTOR))
  })
  made['logos/project.png'] = encodePng(logo({ height: PROJECT_LOGO_HEIGHT, main: 'PROJECT LOGO', label: 'PLACEHOLDER', filled: true }))
  for (const [name, main] of PARTNER_LOGOS) {
    made[`logos/${name}.png`] = encodePng(logo({ height: PARTNER_LOGO_HEIGHT, main, label: 'LOGO PLACEHOLDER', filled: false }))
  }
  made['logos/birmingham.svg'] = Buffer.from(BIRMINGHAM_SVG, 'utf8')
  made['music/sting-opening.wav'] = encodeWav(synthesise(OPENING))
  made['music/sting-closing.wav'] = encodeWav(synthesise(CLOSING))
  const files = new Map()
  for (const path of PLACEHOLDER_PATHS) {
    if (!made[path]) throw new Error(`media-placeholders: nothing made for ${path}`)
    files.set(path, made[path])
  }
  if (files.size !== Object.keys(made).length) throw new Error('media-placeholders: a file was made with no listed path')
  return files
}

// ---------------------------------------------------------------------------
// Run directly: write the set
// ---------------------------------------------------------------------------

const scriptPath = fileURLToPath(import.meta.url)
if (process.argv[1] && resolve(process.argv[1]) === scriptPath) {
  const ownDir = resolve(dirname(scriptPath), '..', 'public', 'media')
  const outDir = resolve(process.argv[2] ?? ownDir)
  const files = placeholderFiles()
  for (const [path, bytes] of files) {
    const target = join(outDir, ...path.split('/'))
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, bytes)
  }
  console.log(`media-placeholders: wrote ${files.size} files to ${outDir}`)
  if (outDir === ownDir) {
    // The pins are of the bytes drawn here, never of what was on disk: a file put there by hand cannot pin itself.
    const manifestPath = join(dirname(scriptPath), 'media-manifest.json')
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    manifest.placeholders = Object.fromEntries([...files].map(([path, bytes]) => [`media/${path}`, createHash('sha256').update(bytes).digest('hex')]))
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
    console.log(`media-placeholders: pinned ${files.size} files in ${manifestPath}`)
  }
}
