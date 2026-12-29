// Where ui.wgsl reads its instances from with WebGPU: storage buffers.

@group(0) @binding(1) var<storage, read> quads: array<QuadInst>;
@group(0) @binding(2) var<storage, read> glyphs: array<GlyphInst>;
@group(0) @binding(3) var<storage, read> clips: array<ClipRect>;
@group(0) @binding(4) var<storage, read> strokes: array<StrokeInst>;
@group(0) @binding(5) var<storage, read> images: array<ImageInst>;
@group(0) @binding(8) var<storage, read> triangles: array<TriInst>;

fn quad_at(i: u32) -> QuadInst { return quads[i]; }
fn glyph_at(i: u32) -> GlyphInst { return glyphs[i]; }
fn clip_at(i: u32) -> ClipRect { return clips[i]; }
fn stroke_at(i: u32) -> StrokeInst { return strokes[i]; }
fn image_at(i: u32) -> ImageInst { return images[i]; }
fn triangle_at(i: u32) -> TriInst { return triangles[i]; }
fn clip_count() -> u32 { return arrayLength(&clips); }
