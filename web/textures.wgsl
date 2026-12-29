// Where ui.wgsl reads its instances from with WebGL2, which has no storage buffers: textures whose
// texels hold 16 bytes each, row by row.

@group(0) @binding(1) var quads: texture_2d<u32>;
@group(0) @binding(2) var glyphs: texture_2d<u32>;
@group(0) @binding(3) var clips: texture_2d<u32>;
@group(0) @binding(4) var strokes: texture_2d<u32>;
@group(0) @binding(5) var images: texture_2d<u32>;
@group(0) @binding(8) var triangles: texture_2d<u32>;

// `DATA_WIDTH` in webgl.js.
const WIDTH: u32 = 1024u;

fn place(i: u32) -> vec2<i32> { return vec2<i32>(vec2<u32>(i % WIDTH, i / WIDTH)); }

fn quad_at(i: u32) -> QuadInst {
    let c = textureLoad(quads, place(i * 5u + 2u), 0);
    let d = textureLoad(quads, place(i * 5u + 3u), 0);
    let e = textureLoad(quads, place(i * 5u + 4u), 0);
    return QuadInst(
        bitcast<vec4<f32>>(textureLoad(quads, place(i * 5u), 0)),
        bitcast<vec4<f32>>(textureLoad(quads, place(i * 5u + 1u), 0)),
        c.x, c.y, c.zw, d.xy, d.zw, e.xy, e.zw,
    );
}

fn glyph_at(i: u32) -> GlyphInst {
    let a = textureLoad(glyphs, place(i * 2u), 0);
    let b = textureLoad(glyphs, place(i * 2u + 1u), 0);
    return GlyphInst(bitcast<vec2<f32>>(a.xy), a.zw, b.x, b.y, b.z, b.w);
}

fn clip_at(i: u32) -> ClipRect {
    return ClipRect(
        bitcast<vec4<f32>>(textureLoad(clips, place(i * 2u), 0)),
        bitcast<vec4<f32>>(textureLoad(clips, place(i * 2u + 1u), 0)),
    );
}

fn stroke_at(i: u32) -> StrokeInst {
    let c = textureLoad(strokes, place(i * 4u + 2u), 0);
    return StrokeInst(
        bitcast<vec4<f32>>(textureLoad(strokes, place(i * 4u), 0)),
        bitcast<vec4<f32>>(textureLoad(strokes, place(i * 4u + 1u), 0)),
        c.xy, c.zw,
        textureLoad(strokes, place(i * 4u + 3u), 0),
    );
}

fn image_at(i: u32) -> ImageInst {
    let d = textureLoad(images, place(i * 4u + 3u), 0);
    return ImageInst(
        bitcast<vec4<f32>>(textureLoad(images, place(i * 4u), 0)),
        bitcast<vec4<f32>>(textureLoad(images, place(i * 4u + 1u), 0)),
        bitcast<vec4<f32>>(textureLoad(images, place(i * 4u + 2u), 0)),
        d.xy, d.z, d.w,
    );
}

fn triangle_at(i: u32) -> TriInst {
    let a = bitcast<vec4<f32>>(textureLoad(triangles, place(i * 4u), 0));
    let b = textureLoad(triangles, place(i * 4u + 1u), 0);
    let c = textureLoad(triangles, place(i * 4u + 2u), 0);
    return TriInst(a.xy, a.zw, bitcast<vec2<f32>>(b.xy), b.zw, c.xy, c.zw, textureLoad(triangles, place(i * 4u + 3u), 0));
}

// A texture doesn't know how much of it is in use, so webgl.js passes the number of clips.
fn clip_count() -> u32 { return u.frame_ix; }

// Copies the finished frame to the canvas, which WebGL2 neither encodes as sRGB nor starts at the top.
@fragment
fn present_fs(in: CoverOut) -> @location(0) vec4<f32> {
    let c = textureSampleLevel(image_tex, image_samp, vec2<f32>(in.uv.x, 1.0 - in.uv.y), 0.0).rgb;
    return vec4<f32>(txb_srgb_encode(c.r), txb_srgb_encode(c.g), txb_srgb_encode(c.b), 1.0);
}
