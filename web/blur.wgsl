// Blurs the page behind boxes with `frost`, as lib/native/blur_linux.c does in a desktop app. It goes
// behind ui.wgsl, whose types, bindings and functions it uses.

struct CoverOut {
    @builtin(position) pos: vec4<f32>,
    @location(0) uv: vec2<f32>,
}

@vertex
fn cover_vs(@builtin(vertex_index) i: u32) -> CoverOut {
    let p = vec2<f32>(f32((i << 1u) & 2u), f32(i & 2u));
    return CoverOut(vec4<f32>(p * 2.0 - 1.0, 0.0, 1.0), vec2<f32>(p.x, 1.0 - p.y));
}

@fragment
fn copy_fs(in: CoverOut) -> @location(0) vec4<f32> {
    return textureSampleLevel(image_tex, image_samp, in.uv, 0.0);
}

// A Gaussian blur with a deviation of 4 points, on a texture with half the pixels of the canvas.
fn blur(uv: vec2<f32>, along: vec2<f32>) -> vec4<f32> {
    var weights = array<f32, 5>(0.2042, 0.1802, 0.1238, 0.0663, 0.0276);
    let by_one = along * max(u.scale, 1.0) / vec2<f32>(textureDimensions(image_tex));
    var sum = textureSampleLevel(image_tex, image_samp, uv, 0.0) * weights[0];
    for (var i = 1; i < 5; i++) {
        let by = by_one * f32(i);
        sum += (textureSampleLevel(image_tex, image_samp, uv + by, 0.0)
            + textureSampleLevel(image_tex, image_samp, uv - by, 0.0)) * weights[i];
    }
    return sum;
}

@fragment
fn blur_x_fs(in: CoverOut) -> @location(0) vec4<f32> { return blur(in.uv, vec2<f32>(1.0, 0.0)); }

@fragment
fn blur_y_fs(in: CoverOut) -> @location(0) vec4<f32> { return blur(in.uv, vec2<f32>(0.0, 1.0)); }

@vertex
fn frost_vs(@builtin(vertex_index) i: u32, @builtin(instance_index) quad: u32) -> QuadVOut {
    let q = quad_at(quad);
    let has_frost = (q.flags & 16u) != 0u && q.kind != 1u;
    let pt = q.rect.xy - 1.0 + unit_quad(i) * (q.rect.zw + 2.0);
    var out: QuadVOut;
    out.pt = pt;
    out.pos = select(vec4<f32>(2.0, 2.0, 0.0, 1.0), to_ndc(pt), has_frost);
    out.iid = quad;
    return out;
}

@fragment
fn frost_fs(in: QuadVOut) -> @location(0) vec4<f32> {
    let q = quad_at(in.iid);
    let aa = 0.5 / max(u.scale, 1.0);
    let pt = frag_pt(in.pos.xy);
    var shown = clamp(f16x4(q.border).w, 0.0, 1.0);
    if ((q.flags & 32u) != 0u) {
        let slot = q.flags >> 16u;
        if (slot >= clip_count()) { discard; }
        shown *= clip_coverage(clip_at(slot), pt, aa);
    } else if (clipped(q.clip, pt)) {
        discard;
    }
    let half_size = q.rect.zw * 0.5;
    let p = pt - (q.rect.xy + half_size);
    let edge = sdf_rrect(p, half_size, quad_corner_radius(p, f16x4(q.radii)), (q.flags & 1u) != 0u);
    shown *= clamp(0.5 - edge / (2.0 * aa), 0.0, 1.0);
    let blurred = textureSampleLevel(image_tex, image_samp, in.pos.xy / max(target_px, vec2<f32>(1.0)), 0.0);
    return vec4<f32>(blurred.rgb * shown, shown);
}
