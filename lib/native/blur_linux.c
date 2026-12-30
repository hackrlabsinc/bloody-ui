// Blurs what is behind boxes with `frost` on Linux.
//
// `ui` marks these boxes on every platform, but only blurs behind them on macOS. On Linux it draws the
// page and its overlays in one render pass, through functions of wgpu-native. This file defines some of
// those functions. When a frame has a box with `frost`, it draws the page into a texture instead,
// blurs that, and continues with the overlays in a second pass. Other calls go straight to wgpu-native.
#define _GNU_SOURCE
#include "backdrop_linux.h"
#include <stdint.h>

#if defined(__linux__) && defined(__has_include)
#if __has_include(<webgpu/webgpu.h>)
#define HAS_WGPU 1
#endif
#endif

#ifdef HAS_WGPU
#include "gpu_linux.h"
#include <dlfcn.h>
#include <stdbool.h>
#include <stdlib.h>
#include <string.h>
#include <webgpu/webgpu.h>

// The bindings of `ui`'s frame, which `make_frame_group` in its wgpu_linux.c creates.
#define FRAME_BINDINGS 10u
#define VERTICES_PER_QUAD 6u

// Goes behind the shader of `ui`, whose types, bindings and functions it uses.
static const char blur_shader[] =
    "struct CoverOut { @builtin(position) pos: vec4<f32>, @location(0) uv: vec2<f32> }\n"
    "@vertex fn bloodyui_cover_vs(@builtin(vertex_index) i: u32) -> CoverOut {\n"
    "    let p = vec2<f32>(f32((i << 1u) & 2u), f32(i & 2u));\n"
    "    return CoverOut(vec4<f32>(p * 2.0 - 1.0, 0.0, 1.0), vec2<f32>(p.x, 1.0 - p.y));\n"
    "}\n"
    "@fragment fn bloodyui_copy_fs(in: CoverOut) -> @location(0) vec4<f32> {\n"
    "    return textureSampleLevel(image_tex, image_samp, in.uv, 0.0);\n"
    "}\n"
    // A Gaussian blur with a deviation of 4 points, on a texture with half the pixels of the window.
    "fn bloodyui_blur(uv: vec2<f32>, along: vec2<f32>) -> vec4<f32> {\n"
    "    var weights = array<f32, 5>(0.2042, 0.1802, 0.1238, 0.0663, 0.0276);\n"
    "    let step = along * max(u.scale, 1.0) / vec2<f32>(textureDimensions(image_tex));\n"
    "    var sum = textureSampleLevel(image_tex, image_samp, uv, 0.0) * weights[0];\n"
    "    for (var i = 1; i < 5; i++) {\n"
    "        let by = step * f32(i);\n"
    "        sum += (textureSampleLevel(image_tex, image_samp, uv + by, 0.0) + textureSampleLevel(image_tex, image_samp, uv - by, 0.0)) * weights[i];\n"
    "    }\n"
    "    return sum;\n"
    "}\n"
    "@fragment fn bloodyui_blur_x_fs(in: CoverOut) -> @location(0) vec4<f32> { return bloodyui_blur(in.uv, vec2<f32>(1.0, 0.0)); }\n"
    "@fragment fn bloodyui_blur_y_fs(in: CoverOut) -> @location(0) vec4<f32> { return bloodyui_blur(in.uv, vec2<f32>(0.0, 1.0)); }\n"
    "@vertex fn bloodyui_frost_vs(@builtin(vertex_index) i: u32, @builtin(instance_index) quad: u32) -> QuadVOut {\n"
    "    let q = quads[quad];\n"
    "    let has_frost = (q.flags & 16u) != 0u && q.kind != 1u;\n"
    "    let pt = q.rect.xy - 1.0 + unit_quad(i) * (q.rect.zw + 2.0);\n"
    "    var out: QuadVOut;\n"
    "    out.pt = pt;\n"
    "    out.pos = select(vec4<f32>(2.0, 2.0, 0.0, 1.0), to_ndc(pt), has_frost);\n"
    "    out.iid = quad;\n"
    "    return out;\n"
    "}\n"
    "fn bloodyui_coverage(in: QuadVOut) -> f32 {\n"
    "    let q = quads[in.iid];\n"
    "    let aa = 0.5 / max(u.scale, 1.0);\n"
    "    let pt = frag_pt(in.pos.xy);\n"
    "    var shown = clamp(f16x4(q.border).w, 0.0, 1.0);\n"
    "    if ((q.flags & 32u) != 0u) {\n"
    "        let slot = q.flags >> 16u;\n"
    "        if (slot >= arrayLength(&clips)) { discard; }\n"
    "        shown *= clip_coverage(clips[slot], pt, aa);\n"
    "    } else if (clipped(q.clip, pt)) {\n"
    "        discard;\n"
    "    }\n"
    "    let half_size = q.rect.zw * 0.5;\n"
    "    let p = pt - (q.rect.xy + half_size);\n"
    "    let distance = sdf_rrect(p, half_size, quad_corner_radius(p, f16x4(q.radii)), (q.flags & 1u) != 0u);\n"
    "    return shown * clamp(0.5 - distance / (2.0 * aa), 0.0, 1.0);\n"
    "}\n"
    "fn bloodyui_blurred(in: QuadVOut) -> vec4<f32> {\n"
    "    return textureSampleLevel(image_tex, image_samp, in.pos.xy / max(target_px, vec2<f32>(1.0)), 0.0);\n"
    "}\n"
    "@fragment fn bloodyui_frost_fs(in: QuadVOut) -> @location(0) vec4<f32> {\n"
    "    let shown = bloodyui_coverage(in);\n"
    "    return vec4<f32>(bloodyui_blurred(in).rgb * shown, shown);\n"
    "}\n"
    "@fragment fn bloodyui_frost_alpha_fs(in: QuadVOut) -> @location(0) vec4<f32> {\n"
    "    return vec4<f32>(0.0, 0.0, 0.0, bloodyui_blurred(in).a * bloodyui_coverage(in));\n"
    "}\n";

typedef struct Layer {
    WGPUTexture texture;
    WGPUTextureView view;
    WGPUBindGroup group;
} Layer;

// What the blur needs from one device of `ui`, and creates on it.
typedef struct Blur {
    WGPUDevice device;
    WGPUStringView shader; // the source from `ui`, which is a constant there
    WGPUTextureFormat format;
    WGPURenderPipeline quads;
    WGPUBindGroupLayout frame_layout;
    bool is_ready;
    bool has_failed;
    WGPUBindGroupLayout image_layout;
    WGPUSampler sampler;
    WGPURenderPipeline copy, blur_x, blur_y, frost;
    // For windows that show the desktop. The first makes room in the alpha channel, the second fills it.
    WGPURenderPipeline clear_frost, frost_alpha;
    uint32_t width, height;
    Layer page, small, blurred;
    struct Blur *next;
} Blur;

typedef struct Target {
    WGPUTextureView view;
    uint32_t width, height;
} Target;

// The frame that is being drawn.
typedef struct Frame {
    Blur *blur;
    WGPUCommandEncoder encoder;
    WGPURenderPassColorAttachment target;
    WGPURenderPassEncoder page;     // the pass `ui` knows
    WGPURenderPassEncoder overlays; // the one that takes over from it, or NULL
    WGPURenderPipeline pipeline;
    WGPUBindGroup group;
} Frame;

#define MAX_TARGETS 8u

// `ui` draws every window on one thread.
static _Thread_local Blur *blurs;
static _Thread_local Blur *current;
static _Thread_local Target targets[MAX_TARGETS];
static _Thread_local uint32_t next_target;
static _Thread_local Frame frame;
static _Thread_local uint32_t first_overlay;
static _Thread_local uint32_t overlay_count; // 0 when no box has `frost`

// The function that this file's one of the same name stands in for.
#define REAL(name) \
    static __typeof__(&name) real; \
    if (!real) real = (__typeof__(&name))dlsym(RTLD_NEXT, #name); \
    if (!real) abort()

static bool is_named(WGPUStringView name, const char *expected) {
    size_t length = strlen(expected);
    if (!name.data) return false;
    if (name.length == WGPU_STRLEN) return strcmp(name.data, expected) == 0;
    return name.length == length && memcmp(name.data, expected, length) == 0;
}

static WGPUStringView named(const char *name) { return (WGPUStringView){.data = name, .length = strlen(name)}; }

static Blur *blur_of(WGPUDevice device) {
    for (Blur *blur = blurs; blur; blur = blur->next) {
        if (blur->device == device) return blur;
    }
    Blur *blur = calloc(1, sizeof *blur);
    if (!blur) return NULL;
    blur->device = device;
    blur->next = blurs;
    blurs = blur;
    return blur;
}

static void drop_layer(Layer *layer) {
    if (layer->group) wgpuBindGroupRelease(layer->group);
    if (layer->view) wgpuTextureViewRelease(layer->view);
    if (layer->texture) wgpuTextureRelease(layer->texture);
    *layer = (Layer){0};
}

static void drop_blur(Blur *blur) {
    drop_layer(&blur->page);
    drop_layer(&blur->small);
    drop_layer(&blur->blurred);
    WGPURenderPipeline pipelines[] = {blur->copy, blur->blur_x, blur->blur_y, blur->frost, blur->clear_frost, blur->frost_alpha};
    for (size_t i = 0; i < sizeof pipelines / sizeof *pipelines; i++) {
        if (pipelines[i]) wgpuRenderPipelineRelease(pipelines[i]);
    }
    if (blur->sampler) wgpuSamplerRelease(blur->sampler);
    if (blur->image_layout) wgpuBindGroupLayoutRelease(blur->image_layout);
    free(blur);
}

static WGPURenderPipeline make_pipeline(
    Blur *blur, WGPUShaderModule module, WGPUPipelineLayout layout, const char *vertex, const char *fragment, const WGPUBlendState *blend
) {
    WGPUColorTargetState target = WGPU_COLOR_TARGET_STATE_INIT;
    target.format = blur->format;
    target.blend = blend;
    target.writeMask = WGPUColorWriteMask_All;
    WGPUFragmentState stage = WGPU_FRAGMENT_STATE_INIT;
    stage.module = module;
    stage.entryPoint = named(fragment);
    stage.targetCount = 1;
    stage.targets = &target;
    WGPURenderPipelineDescriptor desc = WGPU_RENDER_PIPELINE_DESCRIPTOR_INIT;
    desc.layout = layout;
    desc.vertex.module = module;
    desc.vertex.entryPoint = named(vertex);
    desc.primitive.topology = WGPUPrimitiveTopology_TriangleList;
    desc.multisample.count = 1;
    desc.multisample.mask = 0xFFFFFFFFu;
    desc.fragment = &stage;
    return wgpuDeviceCreateRenderPipeline(blur->device, &desc);
}

static WGPUShaderModule make_module(Blur *blur) {
    size_t length = blur->shader.length == WGPU_STRLEN ? strlen(blur->shader.data) : blur->shader.length;
    char *source = malloc(length + sizeof blur_shader);
    if (!source) return NULL;
    memcpy(source, blur->shader.data, length);
    memcpy(source + length, blur_shader, sizeof blur_shader);
    WGPUShaderSourceWGSL wgsl = WGPU_SHADER_SOURCE_WGSL_INIT;
    wgsl.code = (WGPUStringView){.data = source, .length = length + sizeof blur_shader - 1};
    WGPUShaderModuleDescriptor desc = WGPU_SHADER_MODULE_DESCRIPTOR_INIT;
    desc.nextInChain = &wgsl.chain;
    WGPUShaderModule module = wgpuDeviceCreateShaderModule(blur->device, &desc);
    free(source);
    return module;
}

static bool make_pipelines(Blur *blur) {
    if (blur->is_ready || blur->has_failed) return blur->is_ready;
    blur->has_failed = true;
    if (!blur->shader.data || !blur->frame_layout || !blur->quads) return false;

    WGPUBindGroupLayoutEntry entries[2] = {WGPU_BIND_GROUP_LAYOUT_ENTRY_INIT, WGPU_BIND_GROUP_LAYOUT_ENTRY_INIT};
    entries[0].binding = 0;
    entries[0].visibility = WGPUShaderStage_Fragment;
    entries[0].texture.sampleType = WGPUTextureSampleType_Float;
    entries[0].texture.viewDimension = WGPUTextureViewDimension_2D;
    entries[1].binding = 1;
    entries[1].visibility = WGPUShaderStage_Fragment;
    entries[1].sampler.type = WGPUSamplerBindingType_Filtering;
    WGPUBindGroupLayoutDescriptor group = WGPU_BIND_GROUP_LAYOUT_DESCRIPTOR_INIT;
    group.entryCount = 2;
    group.entries = entries;
    blur->image_layout = wgpuDeviceCreateBindGroupLayout(blur->device, &group);

    WGPUSamplerDescriptor sampler = WGPU_SAMPLER_DESCRIPTOR_INIT;
    sampler.addressModeU = sampler.addressModeV = WGPUAddressMode_ClampToEdge;
    sampler.minFilter = sampler.magFilter = WGPUFilterMode_Linear;
    blur->sampler = wgpuDeviceCreateSampler(blur->device, &sampler);
    if (!blur->image_layout || !blur->sampler) return false;

    WGPUBindGroupLayout groups[2] = {blur->frame_layout, blur->image_layout};
    WGPUPipelineLayoutDescriptor both = WGPU_PIPELINE_LAYOUT_DESCRIPTOR_INIT;
    both.bindGroupLayoutCount = 2;
    both.bindGroupLayouts = groups;
    WGPUPipelineLayout layout = wgpuDeviceCreatePipelineLayout(blur->device, &both);
    WGPUShaderModule module = layout ? make_module(blur) : NULL;
    if (module) {
        WGPUBlendState over = {
            .color = {.operation = WGPUBlendOperation_Add, .srcFactor = WGPUBlendFactor_One, .dstFactor = WGPUBlendFactor_OneMinusSrcAlpha},
            .alpha = {.operation = WGPUBlendOperation_Add, .srcFactor = WGPUBlendFactor_Zero, .dstFactor = WGPUBlendFactor_One},
        };
        WGPUBlendState make_room = over;
        make_room.alpha.dstFactor = WGPUBlendFactor_OneMinusSrcAlpha;
        WGPUBlendState add = {
            .color = {.operation = WGPUBlendOperation_Add, .srcFactor = WGPUBlendFactor_One, .dstFactor = WGPUBlendFactor_One},
            .alpha = {.operation = WGPUBlendOperation_Add, .srcFactor = WGPUBlendFactor_One, .dstFactor = WGPUBlendFactor_One},
        };
        blur->copy = make_pipeline(blur, module, layout, "bloodyui_cover_vs", "bloodyui_copy_fs", NULL);
        blur->blur_x = make_pipeline(blur, module, layout, "bloodyui_cover_vs", "bloodyui_blur_x_fs", NULL);
        blur->blur_y = make_pipeline(blur, module, layout, "bloodyui_cover_vs", "bloodyui_blur_y_fs", NULL);
        blur->frost = make_pipeline(blur, module, layout, "bloodyui_frost_vs", "bloodyui_frost_fs", &over);
        blur->clear_frost = make_pipeline(blur, module, layout, "bloodyui_frost_vs", "bloodyui_frost_fs", &make_room);
        blur->frost_alpha = make_pipeline(blur, module, layout, "bloodyui_frost_vs", "bloodyui_frost_alpha_fs", &add);
        wgpuShaderModuleRelease(module);
    }
    if (layout) wgpuPipelineLayoutRelease(layout);
    blur->is_ready = blur->copy && blur->blur_x && blur->blur_y && blur->frost && blur->clear_frost && blur->frost_alpha;
    blur->has_failed = !blur->is_ready;
    return blur->is_ready;
}

static bool make_layer(Blur *blur, Layer *layer, uint32_t width, uint32_t height) {
    drop_layer(layer);
    WGPUTextureDescriptor desc = WGPU_TEXTURE_DESCRIPTOR_INIT;
    desc.usage = WGPUTextureUsage_RenderAttachment | WGPUTextureUsage_TextureBinding;
    desc.size = (WGPUExtent3D){width, height, 1};
    desc.format = blur->format;
    layer->texture = wgpuDeviceCreateTexture(blur->device, &desc);
    layer->view = layer->texture ? wgpuTextureCreateView(layer->texture, NULL) : NULL;
    if (!layer->view) return false;
    WGPUBindGroupEntry entries[2] = {WGPU_BIND_GROUP_ENTRY_INIT, WGPU_BIND_GROUP_ENTRY_INIT};
    entries[0].binding = 0;
    entries[0].textureView = layer->view;
    entries[1].binding = 1;
    entries[1].sampler = blur->sampler;
    WGPUBindGroupDescriptor group = WGPU_BIND_GROUP_DESCRIPTOR_INIT;
    group.layout = blur->image_layout;
    group.entryCount = 2;
    group.entries = entries;
    layer->group = wgpuDeviceCreateBindGroup(blur->device, &group);
    return layer->group;
}

static bool make_layers(Blur *blur, uint32_t width, uint32_t height) {
    if (blur->width == width && blur->height == height) return true;
    blur->width = blur->height = 0;
    uint32_t half_width = (width + 1) / 2, half_height = (height + 1) / 2;
    if (!make_layer(blur, &blur->page, width, height)) return false;
    if (!make_layer(blur, &blur->small, half_width, half_height)) return false;
    if (!make_layer(blur, &blur->blurred, half_width, half_height)) return false;
    blur->width = width;
    blur->height = height;
    return true;
}

// The real functions, for the passes this file draws itself.
static WGPURenderPassEncoder begin_pass(WGPUCommandEncoder encoder, const WGPURenderPassDescriptor *desc) {
    REAL(wgpuCommandEncoderBeginRenderPass);
    return real(encoder, desc);
}
static void set_pipeline(WGPURenderPassEncoder pass, WGPURenderPipeline pipeline) {
    REAL(wgpuRenderPassEncoderSetPipeline);
    real(pass, pipeline);
}
static void set_group(WGPURenderPassEncoder pass, uint32_t index, WGPUBindGroup group, size_t count, const uint32_t *offsets) {
    REAL(wgpuRenderPassEncoderSetBindGroup);
    real(pass, index, group, count, offsets);
}
static void draw(WGPURenderPassEncoder pass, uint32_t vertices, uint32_t instances, uint32_t first_vertex, uint32_t first_instance) {
    REAL(wgpuRenderPassEncoderDraw);
    real(pass, vertices, instances, first_vertex, first_instance);
}
static void end_pass(WGPURenderPassEncoder pass) {
    REAL(wgpuRenderPassEncoderEnd);
    real(pass);
}
static void release_pass(WGPURenderPassEncoder pass) {
    REAL(wgpuRenderPassEncoderRelease);
    real(pass);
}

// Fills the target of `pass` with `source`.
static void cover(WGPURenderPassEncoder pass, WGPURenderPipeline pipeline, const Layer *source) {
    set_pipeline(pass, pipeline);
    set_group(pass, 0, frame.group, 0, NULL);
    set_group(pass, 1, source->group, 0, NULL);
    draw(pass, 3, 1, 0, 0);
}

static WGPURenderPassEncoder begin_on(WGPUTextureView view) {
    WGPURenderPassColorAttachment target = WGPU_RENDER_PASS_COLOR_ATTACHMENT_INIT;
    target.view = view;
    target.loadOp = WGPULoadOp_Clear;
    target.storeOp = WGPUStoreOp_Store;
    WGPURenderPassDescriptor desc = WGPU_RENDER_PASS_DESCRIPTOR_INIT;
    desc.colorAttachmentCount = 1;
    desc.colorAttachments = &target;
    return begin_pass(frame.encoder, &desc);
}

static void cover_layer(const Layer *target, WGPURenderPipeline pipeline, const Layer *source) {
    WGPURenderPassEncoder pass = begin_on(target->view);
    if (!pass) return;
    cover(pass, pipeline, source);
    end_pass(pass);
    release_pass(pass);
}

// Ends the page and starts the pass for the overlays, with the page and its blurred parts below them.
static void begin_overlays(bool has_quads) {
    Blur *blur = frame.blur;
    end_pass(frame.page);
    if (has_quads) {
        cover_layer(&blur->small, blur->copy, &blur->page);
        cover_layer(&blur->blurred, blur->blur_x, &blur->small);
        cover_layer(&blur->small, blur->blur_y, &blur->blurred);
    }
    frame.overlays = begin_on(frame.target.view);
    if (!frame.overlays) return;
    cover(frame.overlays, blur->copy, &blur->page);
    if (has_quads) {
        set_group(frame.overlays, 1, blur->small.group, 0, NULL);
        if (bloodyui_shows_desktop) {
            // Both steps for one box before the next, as boxes can overlap.
            for (uint32_t quad = first_overlay; quad < first_overlay + overlay_count; quad++) {
                set_pipeline(frame.overlays, blur->clear_frost);
                draw(frame.overlays, VERTICES_PER_QUAD, 1, 0, quad);
                set_pipeline(frame.overlays, blur->frost_alpha);
                draw(frame.overlays, VERTICES_PER_QUAD, 1, 0, quad);
            }
        } else {
            set_pipeline(frame.overlays, blur->frost);
            draw(frame.overlays, VERTICES_PER_QUAD, overlay_count, 0, first_overlay);
        }
    }
    if (frame.pipeline) set_pipeline(frame.overlays, frame.pipeline);
}

// Whether `pass` is the page of a frame that gets a blur.
static bool is_split(WGPURenderPassEncoder pass) { return frame.blur && pass == frame.page; }

WGPUShaderModule wgpuDeviceCreateShaderModule(WGPUDevice device, const WGPUShaderModuleDescriptor *desc) {
    REAL(wgpuDeviceCreateShaderModule);
    Blur *blur = blur_of(device);
    // The first one is from `ui`, before an app can add its own.
    if (blur && !blur->shader.data && desc->nextInChain && desc->nextInChain->sType == WGPUSType_ShaderSourceWGSL) {
        blur->shader = ((const WGPUShaderSourceWGSL *)desc->nextInChain)->code;
    }
    return real(device, desc);
}

WGPURenderPipeline wgpuDeviceCreateRenderPipeline(WGPUDevice device, const WGPURenderPipelineDescriptor *desc) {
    REAL(wgpuDeviceCreateRenderPipeline);
    WGPURenderPipeline pipeline = real(device, desc);
    if (desc->fragment && desc->fragment->targetCount == 1 && is_named(desc->fragment->entryPoint, "quad_fs")) {
        Blur *blur = blur_of(device);
        if (blur) {
            blur->quads = pipeline;
            blur->format = desc->fragment->targets[0].format;
        }
    }
    return pipeline;
}

WGPUBindGroup wgpuDeviceCreateBindGroup(WGPUDevice device, const WGPUBindGroupDescriptor *desc) {
    REAL(wgpuDeviceCreateBindGroup);
    if (desc->entryCount == FRAME_BINDINGS) {
        Blur *blur = blur_of(device);
        if (blur) blur->frame_layout = desc->layout;
    }
    WGPUTextureView shown = bloodyui_take_shown_view(device, desc);
    if (shown) {
        WGPUBindGroupEntry entries[2] = {desc->entries[0], desc->entries[1]};
        entries[0].textureView = shown;
        WGPUBindGroupDescriptor own = *desc;
        own.entries = entries;
        return real(device, &own);
    }
    return real(device, desc);
}

WGPUTextureView wgpuTextureCreateView(WGPUTexture texture, const WGPUTextureViewDescriptor *desc) {
    REAL(wgpuTextureCreateView);
    WGPUTextureView view = real(texture, desc);
    if (view && (wgpuTextureGetUsage(texture) & WGPUTextureUsage_RenderAttachment)) {
        targets[next_target++ % MAX_TARGETS] = (Target){view, wgpuTextureGetWidth(texture), wgpuTextureGetHeight(texture)};
    }
    return view;
}

WGPUCommandEncoder wgpuDeviceCreateCommandEncoder(WGPUDevice device, const WGPUCommandEncoderDescriptor *desc) {
    REAL(wgpuDeviceCreateCommandEncoder);
    current = blur_of(device);
    return real(device, desc);
}

WGPURenderPassEncoder wgpuCommandEncoderBeginRenderPass(WGPUCommandEncoder encoder, const WGPURenderPassDescriptor *desc) {
    frame = (Frame){0};
    if (overlay_count == 0 || !current || desc->colorAttachmentCount != 1 || !make_pipelines(current)) return begin_pass(encoder, desc);
    const Target *target = NULL;
    // The latest one first, because a view can have the address of an older one.
    for (uint32_t i = 1; i <= MAX_TARGETS && !target; i++) {
        const Target *known = &targets[(next_target - i) % MAX_TARGETS];
        if (known->view == desc->colorAttachments[0].view) target = known;
    }
    if (!target || !make_layers(current, target->width, target->height)) return begin_pass(encoder, desc);

    WGPURenderPassColorAttachment page = desc->colorAttachments[0];
    page.view = current->page.view;
    WGPURenderPassDescriptor page_desc = *desc;
    page_desc.colorAttachments = &page;
    WGPURenderPassEncoder pass = begin_pass(encoder, &page_desc);
    if (pass) frame = (Frame){.blur = current, .encoder = encoder, .target = desc->colorAttachments[0], .page = pass};
    return pass;
}

void wgpuRenderPassEncoderSetPipeline(WGPURenderPassEncoder pass, WGPURenderPipeline pipeline) {
    if (is_split(pass)) {
        frame.pipeline = pipeline;
        if (frame.overlays) pass = frame.overlays;
    }
    set_pipeline(pass, pipeline);
}

void wgpuRenderPassEncoderSetBindGroup(WGPURenderPassEncoder pass, uint32_t index, WGPUBindGroup group, size_t count, const uint32_t *offsets) {
    if (is_split(pass)) {
        if (index == 0) frame.group = group;
        if (frame.overlays) pass = frame.overlays;
    }
    set_group(pass, index, group, count, offsets);
}

void wgpuRenderPassEncoderDraw(WGPURenderPassEncoder pass, uint32_t vertices, uint32_t instances, uint32_t first_vertex, uint32_t first_instance) {
    if (is_split(pass)) {
        // The overlays start at their first box.
        if (!frame.overlays && frame.pipeline == frame.blur->quads && first_instance >= first_overlay) begin_overlays(true);
        if (frame.overlays) pass = frame.overlays;
    }
    draw(pass, vertices, instances, first_vertex, first_instance);
}

void wgpuRenderPassEncoderEnd(WGPURenderPassEncoder pass) {
    if (is_split(pass)) {
        if (!frame.overlays) begin_overlays(false);
        if (frame.overlays) end_pass(frame.overlays);
        return;
    }
    end_pass(pass);
}

void wgpuRenderPassEncoderRelease(WGPURenderPassEncoder pass) {
    if (is_split(pass)) {
        if (frame.overlays) release_pass(frame.overlays);
        frame = (Frame){0};
    }
    release_pass(pass);
}

void wgpuDeviceRelease(WGPUDevice device) {
    REAL(wgpuDeviceRelease);
    bloodyui_forget_gpu(device);
    for (Blur **link = &blurs; *link; link = &(*link)->next) {
        Blur *blur = *link;
        if (blur->device != device) continue;
        *link = blur->next;
        if (current == blur) current = NULL;
        drop_blur(blur);
        break;
    }
    real(device);
}

// The next frame has `count` boxes in its overlays, after `first` others.
uint64_t bloodyui_set_blur(uint64_t first, uint64_t count) {
    first_overlay = (uint32_t)first;
    overlay_count = (uint32_t)count;
    return 1;
}
#else
uint64_t bloodyui_set_blur(uint64_t first, uint64_t count) {
    (void)first; (void)count;
    return 0;
}
#endif
