// Draws frames with WebGPU and the shaders Blood's `ui` uses on Linux.

import { KINDS, Renderer } from './renderer.js'
import { ATLAS_SIZE } from './text.js'

const OVER = {
  color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
  alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
}

async function requestDevice() {
  const adapter = await navigator.gpu?.requestAdapter().catch(() => null)
  return (await adapter?.requestDevice().catch(() => null)) ?? null
}

export class WebGpuRenderer extends Renderer {
  /** Resolves to a renderer for `canvas`, or to `null` where the browser has no WebGPU. */
  static async create(canvas, text, base) {
    const device = await requestDevice()
    if (!device) return null
    const shaders = await Promise.all(
      ['buffers.wgsl', 'ui.wgsl', 'blur.wgsl'].map(async (name) => {
        const response = await fetch(new URL(name, base))
        if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`)
        return response.text()
      }),
    )
    return new WebGpuRenderer(canvas, text, device, shaders.join('\n'))
  }

  constructor(canvas, text, device, code) {
    super(canvas, text)
    this.device = device
    this.code = code
    this.lost = device.lost
    this.context = canvas.getContext('webgpu')
    this.format = navigator.gpu.getPreferredCanvasFormat()
    this.target = `${this.format}-srgb`
    this.context.configure({ device, format: this.format, viewFormats: [this.target], alphaMode: 'opaque' })
    this.buffers = {}
    this.uniforms = this.buffer(16, GPUBufferUsage.UNIFORM)
    this.targetSize = this.buffer(16, GPUBufferUsage.UNIFORM)
    this.nearest = device.createSampler()
    this.smooth = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
    this.atlas = device.createTexture({
      size: [ATLAS_SIZE, ATLAS_SIZE],
      format: 'r8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    })
    this.makePipelines(device.createShaderModule({ code }))
  }

  async replace() {
    const device = await requestDevice()
    return device && new WebGpuRenderer(this.canvas, this.text, device, this.code)
  }

  buffer(size, usage) {
    return this.device.createBuffer({ size, usage: usage | GPUBufferUsage.COPY_DST })
  }

  makePipelines(module) {
    const { device } = this
    const everywhere = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT
    const storage = (binding) => ({ binding, visibility: everywhere, buffer: { type: 'read-only-storage' } })
    this.frameLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: everywhere, buffer: {} },
        ...[1, 2, 3, 4, 5].map(storage),
        { binding: 6, visibility: everywhere, texture: {} },
        { binding: 7, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
        storage(8),
        { binding: 9, visibility: everywhere, buffer: {} },
      ],
    })
    this.imageLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      ],
    })
    const frame = device.createPipelineLayout({ bindGroupLayouts: [this.frameLayout] })
    const both = device.createPipelineLayout({ bindGroupLayouts: [this.frameLayout, this.imageLayout] })
    const pipeline = (layout, vertex, fragment, blend) =>
      device.createRenderPipeline({
        layout,
        vertex: { module, entryPoint: vertex },
        fragment: { module, entryPoint: fragment, targets: [{ format: this.target, blend }] },
      })
    this.pipelines = {
      quads: pipeline(frame, 'quad_vs', 'quad_fs', OVER),
      tris: pipeline(frame, 'tri_vs', 'tri_fs', OVER),
      images: pipeline(both, 'image_vs', 'image_fs', OVER),
      strokes: pipeline(frame, 'stroke_vs', 'stroke_fs', OVER),
      glyphs: pipeline(frame, 'glyph_vs', 'glyph_fs', OVER),
      copy: pipeline(both, 'cover_vs', 'copy_fs'),
      blurX: pipeline(both, 'cover_vs', 'blur_x_fs'),
      blurY: pipeline(both, 'cover_vs', 'blur_y_fs'),
      frost: pipeline(both, 'frost_vs', 'frost_fs', OVER),
    }
  }

  /** Stores an image, in place of `id` unless that is 0, and returns its id. */
  setImage(id, pixels, width, height) {
    const texture = this.device.createTexture({
      size: [width, height],
      format: 'rgba8unorm-srgb',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    })
    this.device.queue.writeTexture({ texture }, pixels, { bytesPerRow: width * 4 }, [width, height])
    const image = id || this.nextImage++
    this.dropImage(image)
    this.images.set(image, { texture, group: this.imageGroup(texture) })
    return image
  }

  dropImage(id) {
    this.images.get(id)?.texture.destroy()
    return this.images.delete(id)
  }

  imageGroup(texture) {
    return this.device.createBindGroup({
      layout: this.imageLayout,
      entries: [
        { binding: 0, resource: texture.createView() },
        { binding: 1, resource: this.smooth },
      ],
    })
  }

  /** Copies `size` bytes to the storage buffer called `name`, which grows as needed. */
  store(name, source, offset, size) {
    let buffer = this.buffers[name]
    if (!buffer || buffer.size < size) {
      buffer?.destroy()
      buffer = this.buffers[name] = this.buffer(Math.max(size * 2, 4096), GPUBufferUsage.STORAGE)
      this.group = null
    }
    if (size > 0) this.device.queue.writeBuffer(buffer, 0, source, offset, size)
  }

  /** Draws the instances that were stored last. */
  render({ width, height, scale }, { page, overlays, frosted }) {
    const { device, text, canvas } = this
    const dirty = text.takeDirty()
    if (dirty) {
      device.queue.writeTexture(
        { texture: this.atlas, origin: [0, dirty[0]] },
        text.atlas,
        { offset: dirty[0] * ATLAS_SIZE, bytesPerRow: ATLAS_SIZE },
        [ATLAS_SIZE, dirty[1] - dirty[0]],
      )
    }
    device.queue.writeBuffer(this.uniforms, 0, new Float32Array([width, height, scale, 0]))
    device.queue.writeBuffer(this.targetSize, 0, new Float32Array([canvas.width, canvas.height]))
    this.bind(text.clipCount)

    const encoder = device.createCommandEncoder()
    const view = this.context.getCurrentTexture().createView({ format: this.target })
    if (frosted) {
      const layers = this.layers()
      this.pass(encoder, layers.page.view, (pass) => this.drawKeys(pass, page))
      this.pass(encoder, layers.small.view, (pass) => this.cover(pass, 'copy', layers.page))
      this.pass(encoder, layers.blurred.view, (pass) => this.cover(pass, 'blurX', layers.small))
      this.pass(encoder, layers.small.view, (pass) => this.cover(pass, 'blurY', layers.blurred))
      this.pass(encoder, view, (pass) => {
        this.cover(pass, 'copy', layers.page)
        pass.setPipeline(this.pipelines.frost)
        pass.setBindGroup(1, layers.small.group)
        pass.draw(6, frosted.count, 0, frosted.first)
        this.drawKeys(pass, overlays)
      })
    } else {
      this.pass(encoder, view, (pass) => this.drawKeys(pass, [...page, ...overlays]))
    }
    device.queue.submit([encoder.finish()])
  }

  bind(clipCount) {
    // The shaders drop what names a clip past the end, so that binding has the exact size.
    if (this.group && this.boundClips === clipCount) return
    this.boundClips = clipCount
    const buffer = (binding, name) => ({ binding, resource: { buffer: this.buffers[name] } })
    this.group = this.device.createBindGroup({
      layout: this.frameLayout,
      entries: [
        { binding: 0, resource: { buffer: this.uniforms } },
        ...KINDS.map((kind) => buffer(kind.binding, kind.name)),
        { binding: 3, resource: { buffer: this.buffers.clips, size: Math.max(clipCount, 1) * 32 } },
        { binding: 6, resource: this.atlas.createView() },
        { binding: 7, resource: this.nearest },
        { binding: 9, resource: { buffer: this.targetSize } },
      ],
    })
  }

  pass(encoder, view, draw) {
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] })
    pass.setBindGroup(0, this.group)
    draw(pass)
    pass.end()
  }

  cover(pass, pipeline, source) {
    pass.setPipeline(this.pipelines[pipeline])
    pass.setBindGroup(1, source.group)
    pass.draw(3)
  }

  drawKeys(pass, keys) {
    let current = ''
    this.forEachRange(keys, ({ name, vertices }, range) => {
      if (current !== name) pass.setPipeline(this.pipelines[(current = name)])
      if (name === 'images') this.drawImages(pass, range)
      else pass.draw(vertices, range.count, 0, range.first)
    })
  }

  /** Each image has its own texture, so they are drawn one by one. */
  drawImages(pass, range) {
    for (let i = range.first; i < range.first + range.count; i++) {
      const image = this.images.get(this.imageIds[i])
      if (!image) continue
      pass.setBindGroup(1, image.group)
      pass.draw(6, 1, 0, i)
    }
  }

  /** Textures for the blur: the page, and two with a quarter of its pixels. */
  layers() {
    const { width, height } = this.canvas
    if (this.blur?.width === width && this.blur.height === height) return this.blur
    for (const layer of ['page', 'small', 'blurred']) this.blur?.[layer].texture.destroy()
    const layer = (width, height) => {
      const texture = this.device.createTexture({
        size: [width, height],
        format: this.target,
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      })
      return { texture, view: texture.createView(), group: this.imageGroup(texture) }
    }
    const half = [Math.ceil(width / 2), Math.ceil(height / 2)]
    this.blur = { width, height, page: layer(width, height), small: layer(...half), blurred: layer(...half) }
    return this.blur
  }
}
