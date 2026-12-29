// Draws frames with WebGL2, for browsers without WebGPU. Its shaders are translated from the same
// source, and read their instances from textures.

import { Renderer } from './renderer.js'
import { ATLAS_SIZE } from './text.js'
import * as shaders from './webgl-shaders.js'

// How many texels of 16 bytes a row of instances has. `WIDTH` in textures.wgsl.
const DATA_WIDTH = 1024
const TEXEL_BYTES = 16
const ROW_BYTES = DATA_WIDTH * TEXEL_BYTES

const FRAME = 0
const TARGET = 1

// What each binding of the shaders is called here. Its place is also its texture unit.
const TEXTURES = {
  '0_1': 'quads',
  '0_2': 'glyphs',
  '0_3': 'clips',
  '0_4': 'strokes',
  '0_5': 'images',
  '0_6': 'atlas',
  '0_8': 'tris',
  '1_0': 'image',
}
const UNITS = Object.values(TEXTURES)

export class WebGlRenderer extends Renderer {
  /** Returns a renderer for `canvas`, or `null` where the browser has no WebGL2. */
  static create(canvas, text) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false })
    return gl && new WebGlRenderer(canvas, text, gl)
  }

  constructor(canvas, text, gl) {
    super(canvas, text)
    this.gl = gl
    this.data = {}
    // WebGL only gives the context back if someone asks for that.
    canvas.addEventListener('webglcontextlost', (event) => event.preventDefault(), { once: true })
    this.lost = new Promise((resolve) => canvas.addEventListener('webglcontextrestored', resolve, { once: true }))
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.disable(gl.DITHER)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.bindVertexArray(gl.createVertexArray())
    this.uniforms = [FRAME, TARGET].map((binding) => {
      const buffer = gl.createBuffer()
      gl.bindBufferBase(gl.UNIFORM_BUFFER, binding, buffer)
      gl.bufferData(gl.UNIFORM_BUFFER, 16, gl.DYNAMIC_DRAW)
      return buffer
    })
    this.atlas = this.texture('atlas', gl.NEAREST)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, ATLAS_SIZE, ATLAS_SIZE)
    this.makePrograms()
  }

  replace() {
    return new WebGlRenderer(this.canvas, this.text, this.gl)
  }

  /** Makes a texture and leaves it bound to the unit called `unit`. */
  texture(unit, filter) {
    const { gl } = this
    const texture = gl.createTexture()
    this.use(unit, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }

  use(unit, texture) {
    const { gl } = this
    gl.activeTexture(gl.TEXTURE0 + UNITS.indexOf(unit))
    gl.bindTexture(gl.TEXTURE_2D, texture)
  }

  makePrograms() {
    const { gl } = this
    const compile = (type, name) => {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, shaders[name])
      gl.compileShader(shader)
      return shader
    }
    const pairs = {
      quads: ['quad_vs', 'quad_fs'],
      tris: ['tri_vs', 'tri_fs'],
      images: ['image_vs', 'image_fs'],
      strokes: ['stroke_vs', 'stroke_fs'],
      glyphs: ['glyph_vs', 'glyph_fs'],
      copy: ['cover_vs', 'copy_fs'],
      blurX: ['cover_vs', 'blur_x_fs'],
      blurY: ['cover_vs', 'blur_y_fs'],
      frost: ['frost_vs', 'frost_fs'],
      present: ['cover_vs', 'present_fs'],
    }
    // Start them all before the first question about one, so that the browser can compile in parallel.
    const linked = Object.entries(pairs).map(([name, [vertex, fragment]]) => {
      const program = gl.createProgram()
      const parts = [compile(gl.VERTEX_SHADER, vertex), compile(gl.FRAGMENT_SHADER, fragment)]
      for (const part of parts) gl.attachShader(program, part)
      gl.linkProgram(program)
      return { name, program, parts }
    })
    this.programs = {}
    for (const { name, program, parts } of linked) {
      if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
        const logs = [...parts.map((part) => gl.getShaderInfoLog(part)), gl.getProgramInfoLog(program)]
        throw new Error(`${name}: ${logs.filter(Boolean).join('\n')}`)
      }
      for (const part of parts) gl.deleteShader(part)
      gl.useProgram(program)
      this.connect(program)
      this.programs[name] = { program, first: gl.getUniformLocation(program, 'naga_vs_first_instance') }
    }
  }

  /** Points the uniforms of `program` to their buffers and texture units. */
  connect(program) {
    const { gl } = this
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORM_BLOCKS); i++) {
      const isFrame = gl.getActiveUniformBlockName(program, i).startsWith('FrameUniforms')
      gl.uniformBlockBinding(program, i, isFrame ? FRAME : TARGET)
    }
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(program, i)
      const [, group, binding] = name.match(/^_group_(\d)_binding_(\d)/) ?? []
      const texture = TEXTURES[`${group}_${binding}`]
      if (texture) gl.uniform1i(gl.getUniformLocation(program, name), UNITS.indexOf(texture))
    }
  }

  /** Stores an image, in place of `id` unless that is 0, and returns its id. */
  setImage(id, pixels, width, height) {
    const { gl } = this
    const texture = this.texture('image', gl.LINEAR)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.SRGB8_ALPHA8, width, height)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    const image = id || this.nextImage++
    this.dropImage(image)
    this.images.set(image, texture)
    return image
  }

  dropImage(id) {
    this.gl.deleteTexture(this.images.get(id) ?? null)
    return this.images.delete(id)
  }

  /** Copies `size` bytes to the texture called `name`, which grows as needed. */
  store(name, source, offset, size) {
    const { gl } = this
    const rows = Math.ceil(size / ROW_BYTES)
    if (!this.data[name] || this.data[name].rows < rows) {
      gl.deleteTexture(this.data[name]?.texture ?? null)
      const texture = this.texture(name, gl.NEAREST)
      this.data[name] = { texture, rows: Math.max(rows * 2, 1) }
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, DATA_WIDTH, this.data[name].rows)
    }
    if (size === 0) return
    this.use(name, this.data[name].texture)
    const words = new Uint32Array(source, offset, size / 4)
    const whole = Math.floor(size / ROW_BYTES)
    const rest = (size % ROW_BYTES) / TEXEL_BYTES
    const upload = (row, width, height) =>
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, width, height, gl.RGBA_INTEGER, gl.UNSIGNED_INT, words, (row * ROW_BYTES) / 4)
    if (whole > 0) upload(0, DATA_WIDTH, whole)
    if (rest > 0) upload(whole, rest, 1)
  }

  /** Draws the instances that were stored last. */
  render({ width, height, scale }, { page, overlays, frosted }) {
    const { gl, text, canvas } = this
    const dirty = text.takeDirty()
    if (dirty) {
      const [from, to] = dirty
      this.use('atlas', this.atlas)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, from, ATLAS_SIZE, to - from, gl.RED, gl.UNSIGNED_BYTE, text.atlas, from * ATLAS_SIZE)
    }
    const uniforms = new Float32Array([width, height, scale, 0])
    new Uint32Array(uniforms.buffer)[3] = text.clipCount
    this.setUniforms(FRAME, uniforms)
    this.setUniforms(TARGET, new Float32Array([canvas.width, canvas.height]))

    const layers = this.layers()
    this.drawTo(layers.page)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    this.drawKeys(page)
    if (frosted) {
      this.cover('copy', layers.page, layers.small)
      this.cover('blurX', layers.small, layers.blurred)
      this.cover('blurY', layers.blurred, layers.small)
      this.drawTo(layers.page)
      this.use('image', layers.small.texture)
      this.drawRange('frost', 6, frosted)
    }
    this.drawKeys(overlays)
    this.cover('present', layers.page, { framebuffer: null, width: canvas.width, height: canvas.height })
  }

  setUniforms(binding, values) {
    const { gl } = this
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.uniforms[binding])
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, values)
  }

  drawTo({ framebuffer, width, height }) {
    const { gl } = this
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    gl.viewport(0, 0, width, height)
  }

  /** Fills `target` with what `program` makes of `source`. */
  cover(program, source, target) {
    const { gl } = this
    this.drawTo(target)
    this.use('image', source.texture)
    gl.disable(gl.BLEND)
    gl.useProgram(this.programs[program].program)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  drawRange(name, vertices, { first, count }) {
    const { gl } = this
    const { program, first: location } = this.programs[name]
    gl.enable(gl.BLEND)
    gl.useProgram(program)
    gl.uniform1ui(location, first)
    gl.drawArraysInstanced(gl.TRIANGLES, 0, vertices, count)
  }

  drawKeys(keys) {
    this.forEachRange(keys, ({ name, vertices }, range) => {
      if (name !== 'images') {
        this.drawRange(name, vertices, range)
        return
      }
      // Each image has its own texture, so they are drawn one by one.
      for (let i = range.first; i < range.first + range.count; i++) {
        const image = this.images.get(this.imageIds[i])
        if (!image) continue
        this.use('image', image)
        this.drawRange(name, vertices, { first: i, count: 1 })
      }
    })
  }

  /** What the frame is drawn to: the page, and two with a quarter of its pixels for the blur. */
  layers() {
    const { gl } = this
    const { width, height } = this.canvas
    if (this.targets?.page.width === width && this.targets.page.height === height) return this.targets
    for (const { texture, framebuffer } of Object.values(this.targets ?? {})) {
      gl.deleteFramebuffer(framebuffer)
      gl.deleteTexture(texture)
    }
    const layer = (width, height) => {
      const texture = this.texture('image', gl.LINEAR)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.SRGB8_ALPHA8, width, height)
      const framebuffer = gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
      return { texture, framebuffer, width, height }
    }
    const half = [Math.ceil(width / 2), Math.ceil(height / 2)]
    this.targets = { page: layer(width, height), small: layer(...half), blurred: layer(...half) }
    return this.targets
  }
}
