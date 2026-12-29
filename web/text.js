// Measures text with a 2D canvas and turns it into glyphs for the renderer. Follows how Blood's `ui`
// lays out text on Linux, but its glyphs are whole words, so the browser does the shaping.

export const ATLAS_SIZE = 2048
export const GLYPH_BYTES = 32

const CLIP_WORDS = 8
const NO_CLIP = 0xffffffff
const MAX_CLIPS = 16384
const FALLBACK = 'system-ui, sans-serif'
const MONO_FACES = new Set([4, 6])
const WEIGHTS = [400, 500, 600, 700, 400, 300, 400]

// `TextRun.align` bits.
const TRIM_CAP = 4
const BANDED = 8
const ON_LIGHT = 16
const ON_DARK = 32
const CLIP_INDEX = 64
export const OVERLAY = 128

// Above this size a quarter of a pixel does not show.
const SINGLE_BIN_PX = 128
// Text in these scripts runs right to left, so its words can't be placed one by one.
const RIGHT_TO_LEFT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/

const linear = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
})

const floatBits = new Float32Array(1)
const intBits = new Uint32Array(floatBits.buffer)

/** The bits of `value` as a 16-bit float. */
export function half(value) {
  floatBits[0] = value
  const bits = intBits[0]
  const sign = (bits >>> 16) & 0x8000
  const exponent = ((bits >>> 23) & 0xff) - 112
  const fraction = bits & 0x7fffff
  if (exponent >= 31) return sign | 0x7bff
  if (exponent <= 0) {
    if (exponent < -10) return sign
    const shift = 14 - exponent
    return sign | (((fraction | 0x800000) + (1 << (shift - 1))) >> shift)
  }
  return sign + (exponent << 10) + ((fraction + 0x1000) >> 13)
}

const halves = (a, b) => (half(a) | (half(b) << 16)) >>> 0

export class Text {
  /** `fonts` names the loaded families for normal and for fixed-width text. */
  constructor(fonts) {
    this.fonts = fonts
    this.scale = 1
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    this.ctx = canvas.getContext('2d', { willReadFrequently: true })
    this.atlas = new Uint8Array(ATLAS_SIZE * ATLAS_SIZE)
    this.glyphs = new ArrayBuffer(4096 * GLYPH_BYTES)
    this.clips = new Float32Array(1024 * CLIP_WORDS)
    this.decoder = new TextDecoder()
    this.sized = new Map()
    this.reset()
    this.view()
  }

  view() {
    this.floats = new Float32Array(this.glyphs)
    this.ints = new Uint32Array(this.glyphs)
  }

  /** Forgets all glyphs, for a new scale or a full atlas. */
  reset() {
    for (const font of this.sized.values()) for (const word of font.words.values()) word.shapes = []
    this.shelfX = this.shelfY = 1
    this.shelfHeight = 0
    this.isFull = false
    this.dirtyFrom = ATLAS_SIZE
    this.dirtyTo = 0
  }

  setScale(scale) {
    if (scale === this.scale) return
    this.scale = scale
    this.sized.clear()
    this.reset()
  }

  /** The font of a face at `sizePt`, in device pixels. */
  font(face, sizePt) {
    const px = Math.max(6, Math.round(Math.max(sizePt, 6) * this.scale * 4) / 4)
    const key = face * 65536 + px * 4
    let font = this.sized.get(key)
    if (font) return font
    const family = MONO_FACES.has(face) ? `"${this.fonts.mono}", monospace` : `"${this.fonts.sans}", ${FALLBACK}`
    font = { css: `${WEIGHTS[face] ?? 400} ${px}px ${family}`, px, words: new Map() }
    this.use(font)
    const metrics = this.ctx.measureText('H')
    font.ascent = metrics.fontBoundingBoxAscent
    font.descent = Math.max(metrics.fontBoundingBoxDescent, 0)
    font.cap = Math.max(metrics.actualBoundingBoxAscent, 0)
    font.line = font.ascent + font.descent
    this.sized.set(key, font)
    return font
  }

  use(font) {
    if (this.current === font) return
    this.current = font
    this.ctx.font = font.css
    this.ctx.fontKerning = 'normal'
    this.ctx.textRendering = 'geometricPrecision'
    this.ctx.fillStyle = '#fff'
  }

  word(font, text) {
    let word = font.words.get(text)
    if (word) return word
    this.use(font)
    word = { text, isSpace: text.charCodeAt(0) === 32, width: this.ctx.measureText(text).width, shapes: [], ends: null }
    font.words.set(text, word)
    return word
  }

  /** Splits one line into words and runs of spaces. */
  words(font, line) {
    if (RIGHT_TO_LEFT.test(line)) return [this.word(font, line)]
    return (line.match(/ +|[^ ]{1,40}/gu) ?? []).map((text) => this.word(font, text))
  }

  /** Where each character of `word` ends, for text that is cut inside a word. */
  ends(font, word) {
    if (word.ends) return word.ends
    this.use(font)
    word.ends = []
    let end = 0
    for (const char of word.text) {
      end += char.length
      word.ends.push({ end, width: this.ctx.measureText(word.text.slice(0, end)).width })
    }
    return word.ends
  }

  /** The longest start of `word` that fits `width`, with at least `least` characters. */
  cut(font, word, width, least) {
    const ends = this.ends(font, word)
    let count = 0
    while (count < ends.length && (count < least || ends[count].width <= width)) count += 1
    return count === 0 ? 0 : ends[count - 1].end
  }

  /** The width of `text` in points. */
  measure(text, sizePt, face) {
    const font = this.font(face, sizePt)
    let width = 0
    for (const word of this.words(font, clean(text))) width += word.width
    return width / this.scale
  }

  metrics(sizePt, face) {
    const font = this.font(face, sizePt)
    return [font.ascent, font.descent, 0, font.cap].map((value) => value / this.scale)
  }

  /** The picture of `word` a number of quarter pixels to the right, or `null` when the atlas is full. */
  shape(font, word, quarter) {
    const known = word.shapes[quarter]
    if (known) return known
    this.use(font)
    const { ctx } = this
    const box = ctx.measureText(word.text)
    const left = Math.ceil(box.actualBoundingBoxLeft) + 1
    const top = Math.ceil(box.actualBoundingBoxAscent) + 1
    const width = left + Math.ceil(box.actualBoundingBoxRight + 0.75) + 1
    const height = top + Math.ceil(box.actualBoundingBoxDescent) + 1
    const shape = { x: 0, y: 0, width: 0, height: 0, left, top }
    if (width <= 2 || height <= 2 || width > ATLAS_SIZE - 2 || height > ATLAS_SIZE - 2) return (word.shapes[quarter] = shape)
    if (this.shelfX + width + 1 >= ATLAS_SIZE) {
      this.shelfX = 1
      this.shelfY += this.shelfHeight + 1
      this.shelfHeight = 0
    }
    if (this.shelfY + height + 1 >= ATLAS_SIZE) {
      this.isFull = true
      return null
    }
    if (width > ctx.canvas.width || height > ctx.canvas.height) {
      ctx.canvas.width = Math.max(ctx.canvas.width, width)
      ctx.canvas.height = Math.max(ctx.canvas.height, height)
      this.current = null
      this.use(font)
    }
    ctx.clearRect(0, 0, width, height)
    ctx.fillText(word.text, left + quarter / 4, top)
    const { data } = ctx.getImageData(0, 0, width, height)
    for (let y = 0; y < height; y++) {
      let to = (this.shelfY + y) * ATLAS_SIZE + this.shelfX
      for (let from = y * width * 4 + 3, end = from + width * 4; from < end; from += 4) this.atlas[to++] = data[from]
    }
    Object.assign(shape, { x: this.shelfX, y: this.shelfY, width, height })
    this.dirtyFrom = Math.min(this.dirtyFrom, shape.y)
    this.dirtyTo = Math.max(this.dirtyTo, shape.y + height)
    this.shelfX += width + 1
    this.shelfHeight = Math.max(this.shelfHeight, height)
    return (word.shapes[quarter] = shape)
  }

  /** Starts a frame whose own `count` clips are at `source` in `floats`. */
  begin(floats, source, count) {
    this.count = 0
    this.frameClips = Math.min(count, MAX_CLIPS)
    this.clipCount = this.frameClips
    this.growClips()
    this.clips.set(floats.subarray(source, source + this.frameClips * CLIP_WORDS))
  }

  growClips() {
    if ((this.clipCount + 1) * CLIP_WORDS <= this.clips.length) return
    const larger = new Float32Array(Math.max(this.clips.length * 2, (this.clipCount + 1) * CLIP_WORDS))
    larger.set(this.clips)
    this.clips = larger
  }

  /** Adds one word with its origin at `x` and its baseline at `base`, both in pixels. */
  place(font, word, x, base, run) {
    const hasBins = font.px <= SINGLE_BIN_PX
    const whole = hasBins ? Math.floor(x) : Math.round(x)
    const quarter = hasBins ? Math.floor((x - whole) * 4) & 3 : 0
    const shape = this.shape(font, word, quarter)
    if (!shape || shape.width === 0) return
    if ((this.count + 1) * GLYPH_BYTES > this.glyphs.byteLength) {
      const larger = new ArrayBuffer(this.glyphs.byteLength * 2)
      new Uint8Array(larger).set(new Uint8Array(this.glyphs))
      this.glyphs = larger
      this.view()
    }
    const { floats, ints } = this
    const at = (this.count++ * GLYPH_BYTES) / 4
    const snapped = Math.round(base)
    const left = whole - shape.left + run.shiftX + run.loose * (x - whole - quarter / 4)
    const top = snapped - shape.top + run.shiftY + run.loose * (base - snapped)
    floats[at] = left * run.zoomX
    floats[at + 1] = top * run.zoomY
    ints[at + 2] = run.color0
    ints[at + 3] = run.color1
    ints[at + 4] = halves(shape.width * run.zoomX, shape.height * run.zoomY)
    ints[at + 5] = halves(shape.x / ATLAS_SIZE, shape.y / ATLAS_SIZE)
    ints[at + 6] = halves(shape.width / ATLAS_SIZE, shape.height / ATLAS_SIZE)
    ints[at + 7] = run.clip
  }

  /** Adds the `TextRun` at word `at` of the wasm memory. `bytes` holds the frame's text. */
  run(memory, at, bytes) {
    const { floats, ints } = memory
    const { scale } = this
    const byte = at * 4
    const length = ints[at + 9]
    const size = memory.bytes[byte + 40] | (memory.bytes[byte + 41] << 8)
    const face = memory.bytes[byte + 42]
    const align = memory.bytes[byte + 43]
    const alpha = memory.bytes[byte + 47]
    let [x, y, width, height] = floats.subarray(at, at + 4)
    if (size === 0 || length === 0 || alpha === 0 || !(width > 1) || !(height > 1)) return

    const run = { shiftX: floats[at + 12], shiftY: floats[at + 13], loose: Math.min(Math.max(floats[at + 14], 0), 1), zoomX: 1, zoomY: 1 }
    const isBanded = (align & (BANDED | CLIP_INDEX)) === (BANDED | CLIP_INDEX)
    const style = isBanded ? ints[at + 5] : 0
    const pitch = ((style >>> 19) & 0xfff) / 16
    const isUntrimmed = pitch > 0 && style >>> 31 === 1
    const box = { x: x + run.shiftX, y: y + run.shiftY, width, height }

    let clip = null
    let radii = null
    if (align & CLIP_INDEX) {
      const slot = ints[at + 4]
      if (!(isBanded && slot === NO_CLIP)) {
        if (slot >= this.frameClips) return
        clip = this.clips.subarray(slot * CLIP_WORDS, slot * CLIP_WORDS + 4)
        radii = this.clips.slice(slot * CLIP_WORDS + 4, slot * CLIP_WORDS + 8)
      }
    } else {
      clip = floats.subarray(at + 4, at + 8)
    }
    if (clip && clip[0] === 0 && clip[1] === 0 && clip[2] === 0 && clip[3] === 0) clip = null
    if (clip && !(clip[3] > 0.5 && clip[2] > 0.5)) return

    if (isBanded) {
      const zoomX = floats[at + 6]
      const zoomY = floats[at + 7]
      if (zoomX > 0) run.zoomX = run.zoomY = zoomX
      if (zoomY > 0) run.zoomY = zoomY
    }
    if (run.zoomX !== 1 || run.zoomY !== 1) {
      x /= run.zoomX
      width /= run.zoomX
      y /= run.zoomY
      height /= run.zoomY
      run.loose = 1
      run.shiftX /= run.zoomX
      run.shiftY /= run.zoomY
    }
    run.shiftX *= scale
    run.shiftY *= scale

    const color = memory.bytes.subarray(byte + 44, byte + 47)
    const opacity = alpha / 255
    run.color0 = halves(linear[color[0]] * opacity, linear[color[1]] * opacity)
    run.color1 = halves(linear[color[2]] * opacity, opacity)
    const polarity = align & ON_LIGHT ? 1 : align & ON_DARK ? 2 : 0
    const fade = clip && floats[at + 15] > 0 ? Math.round(Math.min(255, floats[at + 15]) * 64) & 0x3fff : 0
    run.clip = (this.clipCount | (fade << 16) | (polarity << 30)) >>> 0

    const font = this.font(face, size / 64)
    const from = ints[at + 8]
    const text = this.decoder.decode(bytes.subarray(from, from + length))
    const first = this.count
    const line = { x: x * scale, y: y * scale, width: width * scale, height: height * scale, pitch: pitch * scale, isUntrimmed, align }
    const isWrapped = !(align & TRIM_CAP) && height > (size / 64) * 2.2
    const [top, bottom] = isWrapped ? this.paragraph(font, text, line, run) : this.line(font, text, line, run)
    if (this.count === first) return

    // A run is cut to its own box, or to its lines where they reach out of it.
    let left = box.x
    let right = box.x + box.width
    let upper = box.y
    let lower = box.y + box.height
    if (isUntrimmed) {
      upper = Math.min(upper, ((top + run.shiftY) / scale) * run.zoomY)
      lower = Math.max(lower, ((bottom + run.shiftY) / scale) * run.zoomY)
    }
    if (clip) {
      left = Math.max(left, clip[0])
      right = Math.min(right, clip[0] + clip[2])
      upper = fade ? clip[1] : Math.max(upper, clip[1])
      lower = fade ? clip[1] + clip[3] : Math.min(lower, clip[1] + clip[3])
    }
    if (right - left <= 0.5 || lower - upper <= 0.5 || this.clipCount >= MAX_CLIPS) {
      this.count = first
      return
    }
    const rounded = radii?.some((radius) => radius > 0.01)
    this.growClips()
    const to = this.clipCount++ * CLIP_WORDS
    this.clips.set([left, upper, right - left, lower - upper], to)
    this.clips.set(rounded ? cornersInside(clip, radii, left, upper, right, lower) : [0, 0, 0, 0], to + 4)
  }

  /** One line, cut with an ellipsis where it is too wide. Returns its top and bottom. */
  line(font, text, box, run) {
    const words = this.words(font, clean(text))
    let width = 0
    for (const word of words) width += word.width
    if (width > box.width + this.scale && box.width > 20 * this.scale) {
      const ellipsis = this.word(font, '…')
      const room = box.width - ellipsis.width
      width = 0
      let kept = 0
      while (kept < words.length && width + words[kept].width <= room) width += words[kept++].width
      const rest = words[kept] && this.cut(font, words[kept], room - width, 0)
      words.length = kept
      for (const extra of [rest && this.word(font, this.cutText(words, text, rest)), ellipsis]) {
        if (!extra) continue
        words.push(extra)
        width += extra.width
      }
    }
    let x = box.x
    const align = box.align & 3
    if (align === 1 && width < box.width) x += (box.width - width) / 2
    else if (align === 2 && width < box.width) x += box.width - width
    let base
    let top = box.y
    if (box.align & TRIM_CAP && font.cap > 0) {
      base = box.y + (box.height + font.cap) / 2
    } else if (box.isUntrimmed) {
      top = box.y + (box.height - box.pitch) / 2 + lineInset(font, box.pitch)
      base = top + font.ascent
    } else {
      base = box.y + (box.height + font.ascent - font.descent) / 2
    }
    for (const word of words) {
      if (!word.isSpace) this.place(font, word, x, base, run)
      x += word.width
    }
    return [top, top + font.line]
  }

  /** The start of the word behind `words`, up to `length`. */
  cutText(words, text, length) {
    const from = words.reduce((sum, word) => sum + word.text.length, 0)
    return clean(text).slice(from, from + length)
  }

  /** Lines broken at spaces, as many as fit the box. Returns their top and bottom. */
  paragraph(font, text, box, run) {
    const pitch = box.pitch || font.line
    const inset = box.isUntrimmed ? lineInset(font, pitch) : 0
    const top = box.y + inset
    let base = box.pitch ? top + font.ascent : box.y + pitch - font.descent
    let used = 0
    const fits = () => (box.isUntrimmed ? (used + 1) * pitch : box.pitch ? used * pitch + font.line : (used + 1) * pitch) <= box.height + 0.5
    const emit = (words) => {
      let x = box.x
      for (const word of words) {
        if (!word.isSpace) this.place(font, word, x, base, run)
        x += word.width
      }
      base += pitch
      used += 1
    }
    for (const part of text.split(/\r\n|\r|\n/)) {
      let line = []
      let width = 0
      const queue = this.words(font, clean(part))
      for (let i = 0; i < queue.length; i++) {
        const word = queue[i]
        if (width + word.width <= box.width) {
          line.push(word)
          width += word.width
          continue
        }
        if (!fits()) return [top, top + used * pitch]
        if (word.isSpace) {
          // The spaces where a line breaks take no room.
          emit(line)
          line = []
          width = 0
          continue
        }
        if (line.some((other) => other.isSpace)) {
          let last = line.length - 1
          while (!line[last].isSpace) last -= 1
          const carried = line.splice(last + 1)
          line.pop()
          emit(line)
          line = carried
          width = carried.reduce((sum, other) => sum + other.width, 0)
          i -= 1
          continue
        }
        const end = this.cut(font, word, box.width - width, line.length === 0 ? 1 : 0)
        if (end > 0) line.push(this.word(font, word.text.slice(0, end)))
        emit(line)
        line = []
        width = 0
        if (end < word.text.length) {
          queue[i] = this.word(font, word.text.slice(end))
          i -= 1
        }
      }
      if (!fits()) return [top, top + used * pitch]
      emit(line)
    }
    return [top, top + (used - 1) * pitch + font.line]
  }

  /** The rows of the atlas that changed since the last call, or `null`. */
  takeDirty() {
    if (this.dirtyTo <= this.dirtyFrom) return null
    const rows = [this.dirtyFrom, this.dirtyTo]
    this.dirtyFrom = ATLAS_SIZE
    this.dirtyTo = 0
    return rows
  }
}

/** Blood draws a tab as a space, and line breaks inside a line as nothing. */
const clean = (text) => (/[\t\r\n]/.test(text) ? text.replace(/\t/g, ' ').replace(/[\r\n]/g, '') : text)

/** How far below the top of a line of height `pitch` the font's own line starts. */
function lineInset(font, pitch) {
  const ratio = font.ascent / font.line
  const extra = pitch - font.line
  return extra * (extra >= 0 ? ratio : 1 - ratio)
}

/** The corners of `clip` that a box inside it still shares. */
function cornersInside(clip, radii, left, top, right, bottom) {
  const isLeft = left <= clip[0]
  const isRight = right >= clip[0] + clip[2]
  const isTop = top <= clip[1]
  const isBottom = bottom >= clip[1] + clip[3]
  return [isTop && isLeft, isTop && isRight, isBottom && isRight, isBottom && isLeft].map((is, i) => (is ? radii[i] : 0))
}
