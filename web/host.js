// Runs a Blood `ui` app that was built as WebAssembly in an element of a page. Provides the functions
// of `ui.WindowHost` and `bloodyui.NativeHost`.

import { Accessibility } from './accessibility.js'
import { createRenderer } from './renderer.js'
import { Text } from './text.js'

// The kinds of `ui.engine.HostEvent`.
const TICK = 1
const RESIZE = 2
const MOVE = 3
const DOWN = 4
const UP = 5
const SCROLL = 6
const KEY = 7
const CHARACTER = 8
const BLUR = 12
const FOCUS = 13
const PREEDIT = 15
const COMMIT = 16
const ACTION = 17

const COMPOSED = 1
const PRESS = 1
const FOCUS_NODE = 2
const PRECISE = 0x400000
const CAP_UI_SCALE = 128n
const CAP_ACCESSIBILITY = 8192n
const CAP_IME = 16384n
const EVENT_BYTES = 24
const DISPLAY_BYTES = 64
const DISPLAY_SCALE = 56
const WINDOW = 1n

const KEYS = {
  Tab: 9,
  Enter: 13,
  Escape: 27,
  Backspace: 127,
  ' ': 32,
  ArrowUp: 63232,
  ArrowDown: 63233,
  ArrowLeft: 63234,
  ArrowRight: 63235,
  Insert: 63271,
  Delete: 63272,
  Home: 63273,
  End: 63275,
  PageUp: 63276,
  PageDown: 63277,
}
const CURSORS = ['default', 'pointer', 'text', 'ew-resize', 'ns-resize']
// The numbers of `Cursor.shape` in the library.
const SHAPES = [null, 'grab', 'grabbing', 'crosshair', 'move', 'nwse-resize', 'nesw-resize', 'none']
// The shortcuts that go to the app. The browser keeps the others, such as reload and zoom.
const SHORTCUTS = 'acxvzybk'

const isMac = /Mac|iPhone|iPad/.test(navigator.platform)

// How far a finger moves before its touch is a scroll or a drag.
const TOUCH_SLOP = 8

/**
 * Starts an app in `root` and resolves to it, or to `null` where the browser has neither WebGPU nor WebGL2.
 *
 * `wasm` is the URL of its module, whose exports are called `<name>_open` and `<name>_turn`. `fonts`
 * names the families it draws with, which the page has to declare. In an element narrower than
 * `minWidth`, the app is drawn smaller rather than narrower than that.
 */
export async function start(root, { wasm, name, fonts, isDark = true, minWidth = 0, onError = console.error }) {
  const app = new App(root, name, minWidth, onError)
  const faces = ['400', '500', '600', '700'].map((weight) => `${weight} 16px "${fonts.sans}"`)
  const [renderer, { instance }] = await Promise.all([
    createRenderer(app.canvas, (app.text = new Text(fonts)), import.meta.url),
    WebAssembly.instantiateStreaming(fetch(wasm), { env: app.imports() }),
    ...[...faces, `16px "${fonts.mono}"`].map((font) => document.fonts.load(font)),
  ])
  if (!renderer) return null
  app.open(renderer, instance.exports, isDark)
  return app
}

class App {
  constructor(root, name, minWidth, onError) {
    this.root = root
    this.name = name
    this.minWidth = minWidth
    this.zoom = 1
    this.onError = onError
    this.events = []
    this.commits = []
    this.preedit = new Uint8Array()
    this.clipboard = new Uint8Array()
    this.isActive = false
    this.isVisible = true
    this.frames = 0
    this.encoder = new TextEncoder()
    this.decoder = new TextDecoder()

    this.canvas = document.createElement('canvas')
    this.canvas.setAttribute('aria-hidden', 'true')
    this.input = document.createElement('textarea')
    this.input.setAttribute('autocapitalize', 'off')
    this.input.setAttribute('autocomplete', 'off')
    this.input.setAttribute('autocorrect', 'off')
    this.input.spellcheck = false
    this.input.tabIndex = -1
    this.mirror = document.createElement('div')
    Object.assign(this.canvas.style, { display: 'block', width: '100%', height: '100%', touchAction: 'pinch-zoom' })
    const hidden = { position: 'absolute', opacity: '0', pointerEvents: 'none', overflow: 'hidden' }
    Object.assign(this.input.style, hidden, { width: '1px', height: '1em', padding: '0', border: '0', resize: 'none', font: '16px sans-serif' })
    Object.assign(this.mirror.style, hidden, { inset: '0' })
    root.append(this.canvas, this.input, this.mirror)
    root.tabIndex = 0
    this.accessibility = new Accessibility(this.mirror, root, (id, isPress) => {
      const low = Number(BigInt.asIntN(32, id))
      this.now({ kind: ACTION, mods: isPress ? PRESS : FOCUS_NODE, a: low, b: Number(BigInt.asIntN(32, id >> 32n)) })
    })
  }

  open(renderer, exports, isDark) {
    this.adopt(renderer)
    this.exports = exports
    exports.__wasm_call_ctors?.()
    this.fit()
    this.align()
    const now = new Date()
    const localNs = BigInt(now.getTime() - now.getTimezoneOffset() * 60000) * 1000000n
    this.handle = exports[`${this.name}_open`](this.width, this.height, isDark, localNs)
    this.listen()
    this.push({ kind: RESIZE, a: this.width * 16, b: this.height * 16 })
    this.turn()
  }

  /** Draws with `renderer`, and with a new one whenever the system takes the GPU away from it. */
  adopt(renderer) {
    this.renderer = renderer
    renderer.lost.then(async () => {
      const next = await renderer.replace()
      if (!next) return
      next.restoreImages(renderer)
      this.text.reset()
      this.adopt(next)
      this.redraw()
    }, this.onError)
  }

  /** Draws the last frame again. */
  redraw() {
    if (this.frame) this.renderer.draw(this.memory, this.frame, this.width, this.height)
  }

  /** The views of the wasm memory, which move when it grows. */
  get memory() {
    const { buffer } = this.exports.memory
    if (this.views?.bytes.buffer !== buffer) {
      this.views = { bytes: new Uint8Array(buffer), ints: new Uint32Array(buffer), floats: new Float32Array(buffer) }
    }
    return this.views
  }

  read(pointer, length) {
    return this.decoder.decode(this.memory.bytes.subarray(pointer, pointer + length))
  }

  /** Copies `bytes` to the buffer of a caller, which calls again with a larger one if it is too small. */
  write(bytes, pointer, capacity) {
    if (bytes.length <= capacity) this.memory.bytes.set(bytes, pointer)
    return BigInt(bytes.length)
  }

  imports() {
    const yes = () => 1n
    const no = () => 0n
    const provided = {
      blood_ui_capabilities: () => CAP_UI_SCALE | CAP_ACCESSIBILITY | CAP_IME,
      blood_ui_open: () => WINDOW,
      blood_ui_ui_scale: () => 1,
      blood_ui_window_display: (_, pointer, count) => {
        if (count < 1) return 0n
        const metrics = new DataView(this.memory.bytes.buffer, pointer, DISPLAY_BYTES)
        for (let at = 0; at < DISPLAY_BYTES; at += 4) metrics.setUint32(at, 0, true)
        // The frame of the display, and the part of it that windows can use.
        for (const at of [0, 16]) {
          metrics.setFloat32(at + 8, this.width, true)
          metrics.setFloat32(at + 12, this.height, true)
        }
        metrics.setFloat32(DISPLAY_SCALE, this.canvas.width / this.width, true)
        return 1n
      },
      // Tells the size of the canvas. Reading its pixels isn't possible.
      blood_ui_read_pixels: (_, pointer, length) =>
        length === 0 ? (BigInt(this.canvas.width) << 32n) | BigInt(this.canvas.height) : 0n,
      blood_ui_poll: (_, wait, pointer, capacity) => this.poll(pointer, capacity),
      blood_ui_present_frame: (_, ...frame) => this.present(...frame),
      blood_ui_measure_text: (_, pointer, length, size, face) => this.text.measure(this.read(pointer, length), size, Number(face) & 0xff),
      blood_ui_font_metrics: (_, size, face, pointer, count) => {
        if (count < 4 || !(size > 0)) return 0n
        this.memory.floats.set(this.text.metrics(size, Number(face) & 0xff), pointer / 4)
        return 1n
      },
      blood_ui_image: (_, id, pointer, length, width, height) =>
        BigInt(this.renderer.setImage(Number(id), this.memory.bytes.slice(pointer, pointer + length), Number(width), Number(height))),
      blood_ui_image_release: (_, id) => BigInt(this.renderer.dropImage(Number(id))),
      blood_ui_clipboard_read: (_, pointer, capacity) => this.write(this.clipboard, pointer, capacity),
      blood_ui_clipboard_write: (_, pointer, length) => {
        const text = this.read(pointer, length)
        this.clipboard = this.encoder.encode(text)
        navigator.clipboard?.writeText(text).catch(() => {})
        return 1n
      },
      blood_ui_ime_preedit: (_, pointer, capacity) => this.write(this.preedit, pointer, capacity),
      blood_ui_ime_commit: (_, pointer, capacity) => {
        const next = this.commits[0] ?? new Uint8Array()
        if (next.length <= capacity) this.commits.shift()
        return this.write(next, pointer, capacity)
      },
      blood_ui_set_ime_cursor: (_, pointer) => {
        const [x, y, , height] = this.memory.floats.subarray(pointer / 4, pointer / 4 + 4)
        this.isTyping = this.memory.ints[pointer / 4 + 6] !== 0
        if (this.isTyping) {
          const [left, top, tall] = [x, y, height].map((points) => `${points * this.zoom}px`)
          Object.assign(this.input.style, { left, top, height: tall })
        }
        return 1n
      },
      blood_ui_set_cursor: (_, kind) => {
        this.cursor = CURSORS[kind]
        return 1n
      },
      bloodyui_set_cursor_shape: (_, kind) => {
        this.shape = SHAPES[Number(kind)]
        return 1n
      },
      blood_ui_a11y_update: (_, nodes, count, removed, removedCount, text, length, focused) => {
        this.accessibility.update(this.memory, nodes, count, removed, removedCount, text)
        this.accessibility.focused = BigInt.asUintN(64, focused)
        return 1n
      },
      blood_ui_set_visible: yes,
      blood_ui_set_theme: yes,
      blood_ui_set_min_size: yes,
      // There is nothing behind the canvas, and no window to move. The renderer finds `frost` itself.
      bloodyui_add_window_blur: () => {},
    }
    // A build only imports what its app uses, and may use more than there is here.
    return new Proxy(provided, { get: (known, name) => known[name] ?? no, has: () => true })
  }

  push({ kind, mods = 0, a = 0, b = 0 }) {
    const event = { kind, mods, a: Math.round(a), b: Math.round(b), time: performance.now() }
    const last = this.events.at(-1)
    if (last?.kind === kind && (kind === MOVE || kind === RESIZE || kind === TICK)) this.events.pop()
    this.events.push(event)
    this.schedule()
  }

  /** Handles an event before the browser does, for what it only allows during an input. */
  now(event) {
    this.push(event)
    this.turn()
  }

  poll(pointer, capacity) {
    const count = Math.min(this.events.length, capacity)
    const view = new DataView(this.memory.bytes.buffer)
    for (const [i, event] of this.events.splice(0, count).entries()) {
      const at = pointer + i * EVENT_BYTES
      view.setUint32(at, event.kind, true)
      view.setUint32(at + 4, event.mods, true)
      view.setInt32(at + 8, event.a, true)
      view.setInt32(at + 12, event.b, true)
      view.setBigUint64(at + 16, BigInt(Math.round(event.time * 1e6)), true)
    }
    return BigInt(count)
  }

  present(quads, quadCount, tris, triCount, icons, iconCount, runs, runCount, text, textLength, strokes, strokeCount, images, imageCount, clips, clipCount) {
    this.frames += 1
    this.frame = { quads, quadCount, tris, triCount, runs, runCount, text, textLength, strokes, strokeCount, images, imageCount, clips, clipCount }
    this.renderer.draw(this.memory, this.frame, this.width, this.height)
    return 1n
  }

  /** Draws the next frame when something is there to draw, so an app at rest costs nothing. */
  schedule() {
    if (this.request || !this.handle || !this.isVisible || (!this.isActive && this.events.length === 0)) return
    this.request = requestAnimationFrame(() => {
      this.request = 0
      if (this.isActive) this.push({ kind: TICK })
      this.turn()
    })
  }

  turn() {
    if (!this.handle || this.isTurning) return
    this.isTurning = true
    try {
      this.isActive = this.exports[`${this.name}_turn`](this.handle) !== 0
    } catch (error) {
      this.handle = 0n
      this.onError(error)
      return
    } finally {
      this.isTurning = false
    }
    const cursor = this.shape ?? this.cursor
    if (this.canvas.style.cursor !== cursor) this.canvas.style.cursor = cursor
    this.followFocus()
    this.schedule()
  }

  /** Moves the browser's focus to what the app focused, if the app has it at all. */
  followFocus() {
    if (!this.root.contains(document.activeElement)) return
    const target = this.isTyping ? this.input : (this.accessibility.focusedElement() ?? this.root)
    if (document.activeElement !== target) target.focus({ preventScroll: true, focusVisible: false })
  }

  /** Puts the canvas on whole pixels of the screen, as the browser blurs it anywhere else. */
  align() {
    const ratio = window.devicePixelRatio
    this.canvas.style.translate = ''
    const { left, top } = this.canvas.getBoundingClientRect()
    const [x, y] = [left + window.scrollX, top + window.scrollY].map((at) => (Math.round(at * ratio) - at * ratio) / ratio)
    Object.assign(this.canvas.style, {
      width: `${this.canvas.width / ratio}px`,
      height: `${this.canvas.height / ratio}px`,
      translate: `${x}px ${y}px`,
    })
  }

  /** Matches the canvas to the size of its element. Returns whether that cleared it. */
  fit() {
    const { clientWidth, clientHeight } = this.root
    const [pixelWidth, pixelHeight] = [clientWidth, clientHeight].map((size) => Math.round(size * window.devicePixelRatio))
    if (this.canvas.width === pixelWidth && this.canvas.height === pixelHeight) return false
    this.zoom = this.minWidth > 0 ? Math.min(1, clientWidth / this.minWidth) : 1
    this.width = clientWidth / this.zoom
    this.height = clientHeight / this.zoom
    this.canvas.width = pixelWidth
    this.canvas.height = pixelHeight
    this.text.setScale(window.devicePixelRatio * this.zoom)
    return true
  }

  listen() {
    const { root, canvas, input } = this
    const fit = () => {
      const isCleared = this.fit()
      this.align()
      if (!isCleared || this.width === 0 || this.height === 0) return
      const before = this.frames
      this.now({ kind: RESIZE, a: this.width * 16, b: this.height * 16 })
      // The app has nothing new to draw when only the scale changed.
      if (this.frames === before) this.redraw()
    }
    new ResizeObserver(fit).observe(root)
    // Moves the element without a change of its size, as in a centered page.
    window.addEventListener('resize', () => this.align())
    const watchScale = () => {
      matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener('change', () => {
        fit()
        watchScale()
      }, { once: true })
    }
    watchScale()
    new IntersectionObserver(([entry]) => {
      this.isVisible = entry.isIntersecting
      this.schedule()
    }).observe(root)

    root.addEventListener('focusin', ({ relatedTarget }) => {
      if (!root.contains(relatedTarget) && !this.accessibility.isMoving) this.push({ kind: FOCUS })
    })
    root.addEventListener('focusout', ({ relatedTarget }) => {
      if (!root.contains(relatedTarget) && !this.accessibility.isMoving) this.push({ kind: BLUR })
    })
    root.addEventListener('keydown', (event) => this.keyDown(event))
    root.addEventListener('paste', (event) => {
      event.preventDefault()
      this.clipboard = this.encoder.encode(event.clipboardData.getData('text/plain'))
      this.now({ kind: KEY, mods: 1, a: 'v'.charCodeAt(0) })
    })

    canvas.addEventListener('pointermove', (event) => this.pointerMoved(event))
    canvas.addEventListener('pointerdown', (event) => this.pointerPressed(event))
    canvas.addEventListener('pointerup', (event) => this.pointerReleased(event))
    canvas.addEventListener('pointercancel', () => {
      this.touch = null
      this.push({ kind: BLUR })
    })
    canvas.addEventListener('pointerleave', () => this.push({ kind: MOVE, a: -16, b: -16 }))
    canvas.addEventListener('contextmenu', (event) => event.preventDefault())
    canvas.addEventListener('wheel', (event) => this.wheel(event), { passive: false })

    input.addEventListener('compositionupdate', ({ data }) => this.compose(data))
    input.addEventListener('compositionend', ({ data }) => {
      this.compose('')
      if (data) this.commit(data, COMPOSED)
      input.value = ''
    })
    input.addEventListener('input', ({ isComposing, inputType }) => {
      if (isComposing) return
      const text = input.value
      input.value = ''
      if (inputType !== 'insertCompositionText' && text) this.commit(text, 0)
    })
  }

  compose(text) {
    this.preedit = this.encoder.encode(text)
    this.now({ kind: PREEDIT, mods: text ? 1 : 0, a: this.preedit.length, b: this.preedit.length })
  }

  commit(text, mods) {
    const characters = [...text]
    if (characters.length === 1 && !mods) {
      this.now({ kind: CHARACTER, b: text.codePointAt(0) })
      return
    }
    this.commits.push(this.encoder.encode(text))
    this.now({ kind: COMMIT, mods })
  }

  keyDown(event) {
    if (event.isComposing || event.key === 'Dead' || event.key === 'Process' || event.key === 'Unidentified') return
    const mods = modifiers(event)
    const named = KEYS[event.key]
    // Escape and then Tab moves on to the rest of the page.
    const leaves = event.key === 'Tab' && this.lastKey === 'Escape'
    if (event.key !== 'Shift') this.lastKey = event.key
    if (leaves) {
      this.root.focus({ preventScroll: true })
      return
    }
    if (named) {
      event.preventDefault()
      this.now({ kind: KEY, mods, a: named })
    } else if (event.key.length === 1 || event.key.codePointAt(0) > 0xffff) {
      if (event.ctrlKey || event.metaKey) {
        const key = event.key.toLowerCase()
        // The text to paste comes with the `paste` event.
        if (!(mods & 1) || key === 'v' || !SHORTCUTS.includes(key)) return
        event.preventDefault()
        this.now({ kind: KEY, mods, a: key.charCodeAt(0) })
      } else if (document.activeElement !== this.input) {
        event.preventDefault()
        this.now({ kind: CHARACTER, mods, b: event.key.codePointAt(0) })
      }
    }
  }

  place(event) {
    const box = this.canvas.getBoundingClientRect()
    const unit = 16 / this.zoom
    return { a: (event.clientX - box.left) * unit, b: (event.clientY - box.top) * unit, mods: modifiers(event) }
  }

  pointerPressed(event) {
    this.canvas.setPointerCapture(event.pointerId)
    this.lastKey = ''
    if (!this.root.contains(document.activeElement)) this.root.focus({ preventScroll: true, focusVisible: false })
    // Keeps the focus where the app wants it.
    event.preventDefault()
    this.stopGlide()
    const point = this.place(event)
    this.push({ kind: MOVE, ...point })
    if (event.pointerType === 'touch') {
      this.touch = { ...point, x: event.clientX, y: event.clientY, time: event.timeStamp, speed: 0, mode: 'tap' }
      return
    }
    const button = event.button === 2 ? 1 : event.button === 1 ? 2 : 0
    this.now({ kind: DOWN, ...point, mods: point.mods | (button << 16) })
  }

  pointerMoved(event) {
    const { touch } = this
    const point = this.place(event)
    if (event.pointerType !== 'touch' || touch?.mode === 'drag') {
      this.push({ kind: MOVE, ...point })
      return
    }
    if (!touch) return
    const dx = event.clientX - touch.x
    const dy = event.clientY - touch.y
    if (touch.mode === 'tap') {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < TOUCH_SLOP) return
      touch.mode = Math.abs(dy) > Math.abs(dx) ? 'scroll' : 'drag'
      if (touch.mode === 'drag') {
        this.push({ kind: DOWN, a: touch.a, b: touch.b, mods: touch.mods })
        this.push({ kind: MOVE, ...point })
        return
      }
    }
    this.scroll(dy)
    touch.speed = 0.7 * (dy / Math.max(event.timeStamp - touch.time, 1)) + 0.3 * touch.speed
    Object.assign(touch, { x: event.clientX, y: event.clientY, time: event.timeStamp })
  }

  pointerReleased(event) {
    const point = this.place(event)
    if (event.pointerType !== 'touch') {
      const button = event.button === 2 ? 1 : event.button === 1 ? 2 : 0
      this.now({ kind: UP, ...point, mods: point.mods | (button << 16) })
      return
    }
    const { touch } = this
    this.touch = null
    if (touch?.mode === 'scroll') {
      if (event.timeStamp - touch.time < 60) this.glide(touch.speed)
    } else if (touch) {
      if (touch.mode === 'tap') this.push({ kind: DOWN, ...point })
      this.now({ kind: UP, ...point })
    }
    this.push({ kind: MOVE, a: -16, b: -16 })
  }

  /** Lets the content roll on after a finger lets go at `speed`, in points per millisecond. */
  glide(speed) {
    let last = performance.now()
    const step = (time) => {
      const passed = Math.max(time - last, 0)
      last = time
      speed *= 0.998 ** passed
      if (Math.abs(speed) < 0.02) return
      this.scroll(speed * passed)
      this.gliding = requestAnimationFrame(step)
    }
    this.gliding = requestAnimationFrame(step)
  }

  /** Scrolls by a finger's movement. What the app has no use for scrolls the page. */
  scroll(by) {
    const before = this.frames
    this.now({ kind: SCROLL, mods: PRECISE, b: (by / this.zoom) * 16 })
    if (this.frames === before) window.scrollBy(0, -by)
  }

  stopGlide() {
    cancelAnimationFrame(this.gliding)
  }

  wheel(event) {
    // Pinching zooms the page.
    if (event.ctrlKey) return
    this.stopGlide()
    const unit = event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? this.height : 1 / this.zoom
    const [dx, dy] = event.shiftKey && event.deltaX === 0 ? [event.deltaY, 0] : [event.deltaX, event.deltaY]
    const before = this.frames
    this.push({ kind: MOVE, ...this.place(event) })
    this.now({ kind: SCROLL, mods: modifiers(event) | PRECISE, a: -dx * unit * 16, b: -dy * unit * 16 })
    // What the app has no use for scrolls the page.
    if (this.frames > before) event.preventDefault()
  }
}

/** The bits of the modifiers, where the first is the one for shortcuts. */
function modifiers(event) {
  // The app can't tell that it runs on a Mac and shows Ctrl in its shortcuts, so both keys work there.
  const [primary, other] = isMac ? [event.metaKey || event.ctrlKey, false] : [event.ctrlKey, event.metaKey]
  return (primary ? 1 : 0) | (event.shiftKey ? 2 : 0) | (event.altKey ? 4 : 0) | (other ? 8 : 0)
}
