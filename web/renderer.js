// Turns the frames of Blood's `ui` into sorted instances and glyphs. A subclass draws those with
// WebGPU, or with WebGL2 where a browser lacks it.

import { GLYPH_BYTES, OVERLAY } from './text.js'

const QUAD_FROST = 16
const FLAG_OVERLAY = 4
const LAYER = 256
const RUN_BYTES = 64

// The instances of a frame in the order they cover each other, with where each keeps its flags.
export const KINDS = [
  { name: 'quads', binding: 1, bytes: 80, flags: 9, vertices: 6 },
  { name: 'tris', binding: 8, bytes: 64, flags: 13, vertices: 3 },
  { name: 'images', binding: 5, bytes: 64, flags: 15, vertices: 6 },
  { name: 'strokes', binding: 4, bytes: 64, flags: 14, vertices: 6 },
  { name: 'glyphs', binding: 2, bytes: GLYPH_BYTES, vertices: 6 },
]

/** Sorts instances by their layer and then their band. */
const keyOf = (flags) => ((flags >>> 8) & 0xff) + (flags & FLAG_OVERLAY ? LAYER : 0)

/** Resolves to a renderer for `canvas`, or to `null` where the browser has neither API. */
export async function createRenderer(canvas, text, base) {
  const { WebGpuRenderer } = await import('./webgpu.js')
  const renderer = await WebGpuRenderer.create(canvas, text, base)
  if (renderer) return renderer
  const { WebGlRenderer } = await import('./webgl.js')
  return WebGlRenderer.create(canvas, text)
}

/**
 * A subclass has `store(name, source, offset, size)`, which copies instances to the GPU,
 * `render(size, plan)`, which draws them, `upload(pixels, width, height)`, which makes what `images`
 * holds, and `release(image)`. Its promise `lost` resolves when the system took the GPU away.
 * `replace()` then resolves to a renderer without images, or `null`.
 */
export class Renderer {
  constructor(canvas, text) {
    this.canvas = canvas
    this.text = text
    this.images = new Map()
    // The pixels of `images`, to upload them again.
    this.sources = new Map()
    this.nextImage = 1
    this.staging = new Uint32Array(16384)
  }

  /** Stores an image, in place of `id` unless that is 0, and returns its id. */
  setImage(id, pixels, width, height) {
    const image = id || this.nextImage++
    this.dropImage(image)
    this.images.set(image, this.upload(pixels, width, height))
    this.sources.set(image, { pixels, width, height })
    return image
  }

  dropImage(id) {
    if (this.images.has(id)) this.release(this.images.get(id))
    this.sources.delete(id)
    return this.images.delete(id)
  }

  /** Takes over the images of `other`, whose GPU is gone. */
  restoreImages(other) {
    for (const [id, { pixels, width, height }] of other.sources) this.setImage(id, pixels, width, height)
    this.nextImage = other.nextImage
  }

  /** Draws one frame. `width` is the width of the canvas in points. */
  draw(memory, frame, width, height) {
    const { text, canvas } = this
    if (canvas.width === 0 || canvas.height === 0) return
    const ranges = { glyphs: this.addText(memory, frame) }
    if (text.isFull) {
      // Start over with only the words of this frame.
      text.reset()
      ranges.glyphs = this.addText(memory, frame)
    }
    for (const kind of KINDS) {
      if (kind.name === 'glyphs') continue
      ranges[kind.name] = this.sort(memory, kind, frame[kind.name], frame[`${kind.name.slice(0, -1)}Count`])
    }
    this.store('glyphs', text.glyphs, 0, text.count * GLYPH_BYTES)
    this.store('clips', text.clips.buffer, 0, text.clipCount * 32)

    const keys = new Set(KINDS.flatMap(({ name }) => [...ranges[name].keys()]))
    const order = [...keys].sort((a, b) => a - b)
    this.ranges = ranges
    this.imageIds = this.sortedImages(memory, frame, ranges.images)
    this.render(
      { width, height, scale: canvas.width / width },
      {
        page: order.filter((key) => key < LAYER),
        overlays: order.filter((key) => key >= LAYER),
        frosted: this.frosted(memory, frame, ranges.quads),
      },
    )
  }

  /** Calls `draw` with each kind and range of instances in `keys`, from the back to the front. */
  forEachRange(keys, draw) {
    for (const key of keys) {
      for (const kind of KINDS) {
        const range = this.ranges[kind.name].get(key)
        if (range) draw(kind, range)
      }
    }
  }

  /**
   * Uploads `count` instances sorted by layer and band, and returns where each of those starts.
   * They nearly always are in order already, and then go to the GPU straight from the wasm memory.
   */
  sort(memory, kind, pointer, count) {
    const words = kind.bytes / 4
    const { ints } = memory
    const ranges = new Map()
    let last = -1
    let isSorted = true
    for (let i = 0, at = pointer / 4 + kind.flags; i < count; i++, at += words) {
      const flags = ints[at]
      const key = keyOf(flags)
      const range = ranges.get(key)
      if (range) range.count += 1
      else ranges.set(key, { first: i, count: 1 })
      if (key < last) isSorted = false
      last = key
    }
    if (isSorted) {
      this.store(kind.name, ints.buffer, pointer, count * kind.bytes)
      return ranges
    }
    if (this.staging.length < count * words) this.staging = new Uint32Array(count * words * 2)
    let first = 0
    for (const key of [...ranges.keys()].sort((a, b) => a - b)) {
      const range = ranges.get(key)
      range.first = range.next = first
      first += range.count
    }
    for (let i = 0; i < count; i++) {
      const at = pointer / 4 + i * words
      const flags = ints[at + kind.flags]
      const range = ranges.get(keyOf(flags))
      this.staging.set(ints.subarray(at, at + words), range.next++ * words)
    }
    this.store(kind.name, this.staging.buffer, 0, count * kind.bytes)
    return ranges
  }

  /** Adds the glyphs of all runs, sorted like the other instances. */
  addText(memory, frame) {
    const { text } = this
    text.begin(memory.floats, frame.clips / 4, frame.clipCount)
    const byKey = new Map()
    for (let i = 0; i < frame.runCount; i++) {
      const at = (frame.runs + i * RUN_BYTES) / 4
      const align = memory.bytes[at * 4 + 43]
      const band = (align & 0x48) === 0x48 ? memory.ints[at + 5] & 0xff : 0
      const key = band + (align & OVERLAY ? LAYER : 0)
      const runs = byKey.get(key)
      if (runs) runs.push(at)
      else byKey.set(key, [at])
    }
    const bytes = memory.bytes.subarray(frame.text, frame.text + frame.textLength)
    const ranges = new Map()
    for (const [key, runs] of byKey) {
      const first = text.count
      for (const at of runs) text.run(memory, at, bytes)
      if (text.count > first) ranges.set(key, { first, count: text.count - first })
    }
    return ranges
  }

  /** The boxes above the page, if one of them has `frost`. */
  frosted(memory, frame, ranges) {
    let first = Infinity
    let count = 0
    for (const [key, range] of ranges) {
      if (key < LAYER) continue
      first = Math.min(first, range.first)
      count += range.count
    }
    if (count === 0) return null
    for (let i = 0, at = frame.quads / 4 + 9; i < frame.quadCount; i++, at += 20) {
      const flags = memory.ints[at]
      if (flags & QUAD_FROST && flags & FLAG_OVERLAY) return { first, count }
    }
    return null
  }

  /** The ids of the images in the order `sort` gave them. */
  sortedImages(memory, frame, ranges) {
    const next = new Map([...ranges].map(([key, range]) => [key, range.first]))
    const ids = []
    for (let i = 0, at = frame.images / 4; i < frame.imageCount; i++, at += 16) {
      const key = keyOf(memory.ints[at + 15])
      const to = next.get(key)
      ids[to] = memory.ints[at + 14]
      next.set(key, to + 1)
    }
    return ids
  }
}
