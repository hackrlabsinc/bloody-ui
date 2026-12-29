// Written by translate.sh from textures.wgsl, ui.wgsl and blur.wgsl. Do not edit.

export const quad_vs = `#version 300 es
precision highp float;
precision highp int;
uniform uint naga_vs_first_instance;
struct QuadInst {
vec4 rect;
vec4 clip;
uint kind;
uint flags;
uvec2 radii;
uvec2 border;
uvec2 fill;
uvec2 second_ink;
uvec2 shadow;
};
struct FrameUniforms {
vec2 viewport_pt;
float scale;
uint frame_ix;
};
struct QuadVOut {
vec4 pos;
vec2 pt;
uint iid;
};
const uint WIDTH = 1024u;
uniform highp usampler2D _group_0_binding_1_vs;
layout(std140) uniform FrameUniforms_block_0Vertex { FrameUniforms _group_0_binding_0_vs; };
smooth out vec2 _vs2fs_location0;
flat out uint _vs2fs_location1;
ivec2 place(uint i) {
return ivec2(uvec2((i - WIDTH * (i / WIDTH)), (i / WIDTH)));
}
QuadInst quad_at(uint i_1) {
ivec2 _e6 = place(((i_1 * 5u) + 2u));
uvec4 c = texelFetch(_group_0_binding_1_vs, _e6, 0);
ivec2 _e14 = place(((i_1 * 5u) + 3u));
uvec4 d = texelFetch(_group_0_binding_1_vs, _e14, 0);
ivec2 _e22 = place(((i_1 * 5u) + 4u));
uvec4 e = texelFetch(_group_0_binding_1_vs, _e22, 0);
ivec2 _e28 = place((i_1 * 5u));
uvec4 _e30 = texelFetch(_group_0_binding_1_vs, _e28, 0);
ivec2 _e37 = place(((i_1 * 5u) + 1u));
uvec4 _e39 = texelFetch(_group_0_binding_1_vs, _e37, 0);
return QuadInst(uintBitsToFloat(_e30), uintBitsToFloat(_e39), c.x, c.y, c.zw, d.xy, d.zw, e.xy, e.zw);
}
vec4 f16x4_(uvec2 v) {
return vec4(unpackHalf2x16(v.x), unpackHalf2x16(v.y));
}
vec4 to_ndc(vec2 pt) {
vec2 _e3 = _group_0_binding_0_vs.viewport_pt;
vec2 vp = max(_e3, vec2(1.0));
return vec4((((pt.x / vp.x) * 2.0) - 1.0), (1.0 - ((pt.y / vp.y) * 2.0)), 0.0, 1.0);
}
void main() {
uint vid = uint(gl_VertexID);
uint iid = (uint(gl_InstanceID) + naga_vs_first_instance);
bool local = false;
bool local_1 = false;
vec2 corners[6] = vec2[6](vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0));
QuadVOut out_ = QuadVOut(vec4(0.0), vec2(0.0), 0u);
QuadInst _e2 = quad_at(iid);
vec4 _e4 = f16x4_(_e2.shadow);
if ((_e2.kind == 0u)) {
local = (_e4.x > 0.01);
} else {
local = false;
}
bool _e22 = local;
if (_e22) {
local_1 = (_e4.w > 0.001);
} else {
local_1 = false;
}
bool _e29 = local_1;
float pad = (_e29 ? (((_e4.x * 2.4) + abs(_e4.y)) + 2.0) : 1.5);
vec2 lo = (_e2.rect.xy - vec2(pad));
vec2 hi = ((_e2.rect.xy + _e2.rect.zw) + vec2(pad));
corners = vec2[6](vec2(lo.x, lo.y), vec2(hi.x, lo.y), vec2(lo.x, hi.y), vec2(hi.x, lo.y), vec2(hi.x, hi.y), vec2(lo.x, hi.y));
vec2 _e66 = corners[vid];
out_.pt = _e66;
vec2 _e69 = out_.pt;
vec4 _e70 = to_ndc(_e69);
out_.pos = _e70;
out_.iid = iid;
QuadVOut _e72 = out_;
gl_Position = _e72.pos;
_vs2fs_location0 = _e72.pt;
_vs2fs_location1 = _e72.iid;
gl_Position.yz = vec2(-gl_Position.y, gl_Position.z * 2.0 - gl_Position.w);
return;
}
`

export const tri_vs = `#version 300 es
precision highp float;
precision highp int;
uniform uint naga_vs_first_instance;
struct TriInst {
vec2 a;
vec2 b;
vec2 c;
uvec2 ink_a;
uvec2 ink_b;
uvec2 ink_c;
uvec4 info;
};
struct FrameUniforms {
vec2 viewport_pt;
float scale;
uint frame_ix;
};
struct TriVOut {
vec4 pos;
vec2 pt;
vec4 color;
uint clip_ix;
};
const uint WIDTH = 1024u;
uniform highp usampler2D _group_0_binding_8_vs;
layout(std140) uniform FrameUniforms_block_0Vertex { FrameUniforms _group_0_binding_0_vs; };
smooth out vec2 _vs2fs_location0;
smooth out vec4 _vs2fs_location1;
flat out uint _vs2fs_location2;
ivec2 place(uint i_1) {
return ivec2(uvec2((i_1 - WIDTH * (i_1 / WIDTH)), (i_1 / WIDTH)));
}
TriInst triangle_at(uint i_2) {
ivec2 _e4 = place((i_2 * 4u));
uvec4 _e6 = texelFetch(_group_0_binding_8_vs, _e4, 0);
vec4 a = uintBitsToFloat(_e6);
ivec2 _e13 = place(((i_2 * 4u) + 1u));
uvec4 b = texelFetch(_group_0_binding_8_vs, _e13, 0);
ivec2 _e21 = place(((i_2 * 4u) + 2u));
uvec4 c = texelFetch(_group_0_binding_8_vs, _e21, 0);
ivec2 _e36 = place(((i_2 * 4u) + 3u));
uvec4 _e38 = texelFetch(_group_0_binding_8_vs, _e36, 0);
return TriInst(a.xy, a.zw, uintBitsToFloat(b.xy), b.zw, c.xy, c.zw, _e38);
}
vec4 f16x4_(uvec2 v_1) {
return vec4(unpackHalf2x16(v_1.x), unpackHalf2x16(v_1.y));
}
vec4 to_ndc(vec2 pt) {
vec2 _e3 = _group_0_binding_0_vs.viewport_pt;
vec2 vp = max(_e3, vec2(1.0));
return vec4((((pt.x / vp.x) * 2.0) - 1.0), (1.0 - ((pt.y / vp.y) * 2.0)), 0.0, 1.0);
}
void main() {
uint v = uint(gl_VertexID);
uint i = (uint(gl_InstanceID) + naga_vs_first_instance);
TriInst _e2 = triangle_at(i);
vec2 pt_1 = vec2[3](_e2.a, _e2.b, _e2.c)[v];
uvec2 color = uvec2[3](_e2.ink_a, _e2.ink_b, _e2.ink_c)[v];
vec4 _e13 = to_ndc(pt_1);
vec4 _e14 = f16x4_(color);
TriVOut _tmp_return = TriVOut(_e13, pt_1, _e14, _e2.info.x);
gl_Position = _tmp_return.pos;
_vs2fs_location0 = _tmp_return.pt;
_vs2fs_location1 = _tmp_return.color;
_vs2fs_location2 = _tmp_return.clip_ix;
gl_Position.yz = vec2(-gl_Position.y, gl_Position.z * 2.0 - gl_Position.w);
return;
}
`

export const image_vs = `#version 300 es
precision highp float;
precision highp int;
uniform uint naga_vs_first_instance;
struct ImageInst {
vec4 rect;
vec4 clip;
vec4 uv;
uvec2 tint;
uint image;
uint flags;
};
struct FrameUniforms {
vec2 viewport_pt;
float scale;
uint frame_ix;
};
struct ImageVOut {
vec4 pos;
vec2 pt;
vec2 uv;
uint iid;
};
const uint WIDTH = 1024u;
uniform highp usampler2D _group_0_binding_5_vs;
layout(std140) uniform FrameUniforms_block_0Vertex { FrameUniforms _group_0_binding_0_vs; };
smooth out vec2 _vs2fs_location0;
smooth out vec2 _vs2fs_location1;
flat out uint _vs2fs_location2;
ivec2 place(uint i) {
return ivec2(uvec2((i - WIDTH * (i / WIDTH)), (i / WIDTH)));
}
ImageInst image_at(uint i_1) {
ivec2 _e6 = place(((i_1 * 4u) + 3u));
uvec4 d = texelFetch(_group_0_binding_5_vs, _e6, 0);
ivec2 _e12 = place((i_1 * 4u));
uvec4 _e14 = texelFetch(_group_0_binding_5_vs, _e12, 0);
ivec2 _e21 = place(((i_1 * 4u) + 1u));
uvec4 _e23 = texelFetch(_group_0_binding_5_vs, _e21, 0);
ivec2 _e30 = place(((i_1 * 4u) + 2u));
uvec4 _e32 = texelFetch(_group_0_binding_5_vs, _e30, 0);
return ImageInst(uintBitsToFloat(_e14), uintBitsToFloat(_e23), uintBitsToFloat(_e32), d.xy, d.z, d.w);
}
vec4 to_ndc(vec2 pt) {
vec2 _e3 = _group_0_binding_0_vs.viewport_pt;
vec2 vp = max(_e3, vec2(1.0));
return vec4((((pt.x / vp.x) * 2.0) - 1.0), (1.0 - ((pt.y / vp.y) * 2.0)), 0.0, 1.0);
}
vec2 unit_quad(uint vid_1) {
return vec2(float(((26u >> vid_1) & 1u)), float(((52u >> vid_1) & 1u)));
}
void main() {
uint vid = uint(gl_VertexID);
uint iid = (uint(gl_InstanceID) + naga_vs_first_instance);
ImageVOut out_ = ImageVOut(vec4(0.0), vec2(0.0), vec2(0.0), 0u);
ImageInst _e2 = image_at(iid);
vec2 _e3 = unit_quad(vid);
out_.pt = (_e2.rect.xy + (_e3 * _e2.rect.zw));
vec2 _e14 = out_.pt;
vec4 _e15 = to_ndc(_e14);
out_.pos = _e15;
out_.uv = mix(_e2.uv.xy, _e2.uv.zw, _e3);
out_.iid = iid;
ImageVOut _e23 = out_;
gl_Position = _e23.pos;
_vs2fs_location0 = _e23.pt;
_vs2fs_location1 = _e23.uv;
_vs2fs_location2 = _e23.iid;
gl_Position.yz = vec2(-gl_Position.y, gl_Position.z * 2.0 - gl_Position.w);
return;
}
`

export const stroke_vs = `#version 300 es
precision highp float;
precision highp int;
uniform uint naga_vs_first_instance;
struct StrokeInst {
vec4 ctrl;
vec4 end_w;
uvec2 arc;
uvec2 ink;
uvec4 info;
};
struct FrameUniforms {
vec2 viewport_pt;
float scale;
uint frame_ix;
};
struct StrokeVOut {
vec4 pos;
vec2 pt;
uint iid;
};
const uint WIDTH = 1024u;
uniform highp usampler2D _group_0_binding_4_vs;
layout(std140) uniform FrameUniforms_block_0Vertex { FrameUniforms _group_0_binding_0_vs; };
smooth out vec2 _vs2fs_location0;
flat out uint _vs2fs_location1;
ivec2 place(uint i) {
return ivec2(uvec2((i - WIDTH * (i / WIDTH)), (i / WIDTH)));
}
StrokeInst stroke_at(uint i_1) {
ivec2 _e6 = place(((i_1 * 4u) + 2u));
uvec4 c = texelFetch(_group_0_binding_4_vs, _e6, 0);
ivec2 _e12 = place((i_1 * 4u));
uvec4 _e14 = texelFetch(_group_0_binding_4_vs, _e12, 0);
ivec2 _e21 = place(((i_1 * 4u) + 1u));
uvec4 _e23 = texelFetch(_group_0_binding_4_vs, _e21, 0);
ivec2 _e32 = place(((i_1 * 4u) + 3u));
uvec4 _e34 = texelFetch(_group_0_binding_4_vs, _e32, 0);
return StrokeInst(uintBitsToFloat(_e14), uintBitsToFloat(_e23), c.xy, c.zw, _e34);
}
vec4 to_ndc(vec2 pt) {
vec2 _e3 = _group_0_binding_0_vs.viewport_pt;
vec2 vp = max(_e3, vec2(1.0));
return vec4((((pt.x / vp.x) * 2.0) - 1.0), (1.0 - ((pt.y / vp.y) * 2.0)), 0.0, 1.0);
}
void main() {
uint vid = uint(gl_VertexID);
uint iid = (uint(gl_InstanceID) + naga_vs_first_instance);
vec2 lo = vec2(0.0);
vec2 hi = vec2(0.0);
vec2 corners[6] = vec2[6](vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0), vec2(0.0));
StrokeVOut out_ = StrokeVOut(vec4(0.0), vec2(0.0), 0u);
StrokeInst _e2 = stroke_at(iid);
float pad = (_e2.end_w.z + 2.0);
if ((_e2.info.w == 2u)) {
float r = (_e2.end_w.x + pad);
lo = (_e2.ctrl.xy - vec2(r));
hi = (_e2.ctrl.xy + vec2(r));
} else {
lo = (min(_e2.ctrl.xy, min(_e2.ctrl.zw, _e2.end_w.xy)) - vec2(pad));
hi = (max(_e2.ctrl.xy, max(_e2.ctrl.zw, _e2.end_w.xy)) + vec2(pad));
}
float _e45 = lo.x;
float _e47 = lo.y;
float _e50 = hi.x;
float _e52 = lo.y;
float _e55 = lo.x;
float _e57 = hi.y;
float _e60 = hi.x;
float _e62 = lo.y;
float _e65 = hi.x;
float _e67 = hi.y;
float _e70 = lo.x;
float _e72 = hi.y;
corners = vec2[6](vec2(_e45, _e47), vec2(_e50, _e52), vec2(_e55, _e57), vec2(_e60, _e62), vec2(_e65, _e67), vec2(_e70, _e72));
vec2 _e79 = corners[vid];
out_.pt = _e79;
vec2 _e82 = out_.pt;
vec4 _e83 = to_ndc(_e82);
out_.pos = _e83;
out_.iid = iid;
StrokeVOut _e85 = out_;
gl_Position = _e85.pos;
_vs2fs_location0 = _e85.pt;
_vs2fs_location1 = _e85.iid;
gl_Position.yz = vec2(-gl_Position.y, gl_Position.z * 2.0 - gl_Position.w);
return;
}
`

export const glyph_vs = `#version 300 es
precision highp float;
precision highp int;
uniform uint naga_vs_first_instance;
struct GlyphInst {
vec2 pos;
uvec2 color;
uint size;
uint uv_pos;
uint uv_size;
uint clip_ix;
};
struct FrameUniforms {
vec2 viewport_pt;
float scale;
uint frame_ix;
};
struct GlyphVOut {
vec4 pos;
vec2 uv;
vec2 pt;
vec4 color;
uint clip_ix;
vec2 cell;
vec2 frac;
vec2 size;
};
const uint WIDTH = 1024u;
uniform highp usampler2D _group_0_binding_2_vs;
layout(std140) uniform FrameUniforms_block_0Vertex { FrameUniforms _group_0_binding_0_vs; };
smooth out vec2 _vs2fs_location0;
smooth out vec2 _vs2fs_location1;
flat out vec4 _vs2fs_location2;
flat out uint _vs2fs_location3;
smooth out vec2 _vs2fs_location4;
flat out vec2 _vs2fs_location5;
flat out vec2 _vs2fs_location6;
ivec2 place(uint i) {
return ivec2(uvec2((i - WIDTH * (i / WIDTH)), (i / WIDTH)));
}
GlyphInst glyph_at(uint i_1) {
ivec2 _e4 = place((i_1 * 2u));
uvec4 a = texelFetch(_group_0_binding_2_vs, _e4, 0);
ivec2 _e12 = place(((i_1 * 2u) + 1u));
uvec4 b = texelFetch(_group_0_binding_2_vs, _e12, 0);
return GlyphInst(uintBitsToFloat(a.xy), a.zw, b.x, b.y, b.z, b.w);
}
vec4 f16x4_(uvec2 v) {
return vec4(unpackHalf2x16(v.x), unpackHalf2x16(v.y));
}
vec4 to_ndc(vec2 pt) {
vec2 _e3 = _group_0_binding_0_vs.viewport_pt;
vec2 vp = max(_e3, vec2(1.0));
return vec4((((pt.x / vp.x) * 2.0) - 1.0), (1.0 - ((pt.y / vp.y) * 2.0)), 0.0, 1.0);
}
vec2 unit_quad(uint vid_1) {
return vec2(float(((26u >> vid_1) & 1u)), float(((52u >> vid_1) & 1u)));
}
void main() {
uint vid = uint(gl_VertexID);
uint iid = (uint(gl_InstanceID) + naga_vs_first_instance);
GlyphVOut out_ = GlyphVOut(vec4(0.0), vec2(0.0), vec2(0.0), vec4(0.0), 0u, vec2(0.0), vec2(0.0), vec2(0.0));
GlyphInst _e2 = glyph_at(iid);
vec2 _e3 = unit_quad(vid);
vec2 px0_ = floor(_e2.pos);
vec2 frac = (_e2.pos - px0_);
vec2 grow = ceil(frac);
vec2 sz = unpackHalf2x16(_e2.size);
vec2 uvs = unpackHalf2x16(_e2.uv_size);
out_.cell = ((_e3 * sz) + (_e3 * grow));
vec2 _e20 = out_.cell;
float _e24 = _group_0_binding_0_vs.scale;
out_.pt = ((px0_ + _e20) / vec2(max(_e24, 0.0001)));
vec2 _e31 = out_.pt;
vec4 _e32 = to_ndc(_e31);
out_.pos = _e32;
out_.uv = ((unpackHalf2x16(_e2.uv_pos) + (_e3 * uvs)) + ((_e3 * grow) * (uvs / max(sz, vec2(1.0)))));
vec4 _e47 = f16x4_(_e2.color);
out_.color = _e47;
out_.clip_ix = _e2.clip_ix;
out_.frac = frac;
out_.size = sz;
GlyphVOut _e52 = out_;
gl_Position = _e52.pos;
_vs2fs_location0 = _e52.uv;
_vs2fs_location1 = _e52.pt;
_vs2fs_location2 = _e52.color;
_vs2fs_location3 = _e52.clip_ix;
_vs2fs_location4 = _e52.cell;
_vs2fs_location5 = _e52.frac;
_vs2fs_location6 = _e52.size;
gl_Position.yz = vec2(-gl_Position.y, gl_Position.z * 2.0 - gl_Position.w);
return;
}
`

export const cover_vs = `#version 300 es
precision highp float;
precision highp int;
struct CoverOut {
vec4 pos;
vec2 uv;
};
const uint WIDTH = 1024u;
smooth out vec2 _vs2fs_location0;
void main() {
uint i = uint(gl_VertexID);
vec2 p = vec2(float(((i << 1u) & 2u)), float((i & 2u)));
CoverOut _tmp_return = CoverOut(vec4(((p * 2.0) - vec2(1.0)), 0.0, 1.0), vec2(p.x, (1.0 - p.y)));
gl_Position = _tmp_return.pos;
_vs2fs_location0 = _tmp_return.uv;
gl_Position.yz = vec2(-gl_Position.y, gl_Position.z * 2.0 - gl_Position.w);
return;
}
`

export const frost_vs = `#version 300 es
precision highp float;
precision highp int;
uniform uint naga_vs_first_instance;
struct QuadInst {
vec4 rect;
vec4 clip;
uint kind;
uint flags;
uvec2 radii;
uvec2 border;
uvec2 fill;
uvec2 second_ink;
uvec2 shadow;
};
struct FrameUniforms {
vec2 viewport_pt;
float scale;
uint frame_ix;
};
struct QuadVOut {
vec4 pos;
vec2 pt;
uint iid;
};
const uint WIDTH = 1024u;
uniform highp usampler2D _group_0_binding_1_vs;
layout(std140) uniform FrameUniforms_block_0Vertex { FrameUniforms _group_0_binding_0_vs; };
smooth out vec2 _vs2fs_location0;
flat out uint _vs2fs_location1;
ivec2 place(uint i_1) {
return ivec2(uvec2((i_1 - WIDTH * (i_1 / WIDTH)), (i_1 / WIDTH)));
}
QuadInst quad_at(uint i_2) {
ivec2 _e6 = place(((i_2 * 5u) + 2u));
uvec4 c = texelFetch(_group_0_binding_1_vs, _e6, 0);
ivec2 _e14 = place(((i_2 * 5u) + 3u));
uvec4 d = texelFetch(_group_0_binding_1_vs, _e14, 0);
ivec2 _e22 = place(((i_2 * 5u) + 4u));
uvec4 e = texelFetch(_group_0_binding_1_vs, _e22, 0);
ivec2 _e28 = place((i_2 * 5u));
uvec4 _e30 = texelFetch(_group_0_binding_1_vs, _e28, 0);
ivec2 _e37 = place(((i_2 * 5u) + 1u));
uvec4 _e39 = texelFetch(_group_0_binding_1_vs, _e37, 0);
return QuadInst(uintBitsToFloat(_e30), uintBitsToFloat(_e39), c.x, c.y, c.zw, d.xy, d.zw, e.xy, e.zw);
}
vec4 to_ndc(vec2 pt) {
vec2 _e3 = _group_0_binding_0_vs.viewport_pt;
vec2 vp = max(_e3, vec2(1.0));
return vec4((((pt.x / vp.x) * 2.0) - 1.0), (1.0 - ((pt.y / vp.y) * 2.0)), 0.0, 1.0);
}
vec2 unit_quad(uint vid) {
return vec2(float(((26u >> vid) & 1u)), float(((52u >> vid) & 1u)));
}
void main() {
uint i = uint(gl_VertexID);
uint quad = (uint(gl_InstanceID) + naga_vs_first_instance);
bool local = false;
QuadVOut out_ = QuadVOut(vec4(0.0), vec2(0.0), 0u);
QuadInst _e2 = quad_at(quad);
if (((_e2.flags & 16u) != 0u)) {
local = (_e2.kind != 1u);
} else {
local = false;
}
bool has_frost = local;
vec2 _e20 = unit_quad(i);
vec2 pt_1 = ((_e2.rect.xy - vec2(1.0)) + (_e20 * (_e2.rect.zw + vec2(2.0))));
out_.pt = pt_1;
vec4 _e36 = to_ndc(pt_1);
out_.pos = (has_frost ? _e36 : vec4(2.0, 2.0, 0.0, 1.0));
out_.iid = quad;
QuadVOut _e39 = out_;
gl_Position = _e39.pos;
_vs2fs_location0 = _e39.pt;
_vs2fs_location1 = _e39.iid;
gl_Position.yz = vec2(-gl_Position.y, gl_Position.z * 2.0 - gl_Position.w);
return;
}
`

export const quad_fs = `#version 300 es
precision highp float;
precision highp int;
struct QuadInst {
vec4 rect;
vec4 clip;
uint kind;
uint flags;
uvec2 radii;
uvec2 border;
uvec2 fill;
uvec2 second_ink;
uvec2 shadow;
};
struct ClipRect {
vec4 rect;
vec4 radii;
};
struct FrameUniforms {
vec2 viewport_pt;
float scale;
uint frame_ix;
};
struct QuadVOut {
vec4 pos;
vec2 pt;
uint iid;
};
const uint WIDTH = 1024u;
uniform highp usampler2D _group_0_binding_1_fs;
uniform highp usampler2D _group_0_binding_3_fs;
layout(std140) uniform FrameUniforms_block_0Fragment { FrameUniforms _group_0_binding_0_fs; };
layout(std140) uniform type_6_block_1Fragment { vec2 _group_0_binding_9_fs; };
smooth in vec2 _vs2fs_location0;
flat in uint _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;
ivec2 place(uint i) {
return ivec2(uvec2((i - WIDTH * (i / WIDTH)), (i / WIDTH)));
}
QuadInst quad_at(uint i_1) {
ivec2 _e6 = place(((i_1 * 5u) + 2u));
uvec4 c_1 = texelFetch(_group_0_binding_1_fs, _e6, 0);
ivec2 _e14 = place(((i_1 * 5u) + 3u));
uvec4 d_1 = texelFetch(_group_0_binding_1_fs, _e14, 0);
ivec2 _e22 = place(((i_1 * 5u) + 4u));
uvec4 e = texelFetch(_group_0_binding_1_fs, _e22, 0);
ivec2 _e28 = place((i_1 * 5u));
uvec4 _e30 = texelFetch(_group_0_binding_1_fs, _e28, 0);
ivec2 _e37 = place(((i_1 * 5u) + 1u));
uvec4 _e39 = texelFetch(_group_0_binding_1_fs, _e37, 0);
return QuadInst(uintBitsToFloat(_e30), uintBitsToFloat(_e39), c_1.x, c_1.y, c_1.zw, d_1.xy, d_1.zw, e.xy, e.zw);
}
ClipRect clip_at(uint i_2) {
ivec2 _e4 = place((i_2 * 2u));
uvec4 _e6 = texelFetch(_group_0_binding_3_fs, _e4, 0);
ivec2 _e13 = place(((i_2 * 2u) + 1u));
uvec4 _e15 = texelFetch(_group_0_binding_3_fs, _e13, 0);
return ClipRect(uintBitsToFloat(_e6), uintBitsToFloat(_e15));
}
uint clip_count() {
uint _e2 = _group_0_binding_0_fs.frame_ix;
return _e2;
}
vec4 f16x4_(uvec2 v) {
return vec4(unpackHalf2x16(v.x), unpackHalf2x16(v.y));
}
vec2 frag_pt(vec2 pos) {
float _e3 = _group_0_binding_0_fs.scale;
float s = max(_e3, 0.0001);
vec2 _e8 = _group_0_binding_0_fs.viewport_pt;
vec2 vp = max(_e8, vec2(1.0));
vec2 _e13 = _group_0_binding_9_fs;
vec2 px = max(_e13, vec2(1.0));
return mix(((pos * vp) / px), (pos / vec2(s)), equal(px, (vp * s)));
}
float sharp_fill_cov(vec4 r, vec2 pt) {
bool local_7 = false;
bool local_8 = false;
bool local_9 = false;
if ((pt.x >= r.x)) {
local_7 = (pt.x < (r.x + r.z));
} else {
local_7 = false;
}
bool _e13 = local_7;
if (_e13) {
local_8 = (pt.y >= r.y);
} else {
local_8 = false;
}
bool _e20 = local_8;
if (_e20) {
local_9 = (pt.y < (r.y + r.w));
} else {
local_9 = false;
}
bool inside = local_9;
return (inside ? 1.0 : 0.0);
}
bool clipped(vec4 c, vec2 pt_1) {
bool local_10 = false;
bool local_11 = false;
bool local_12 = false;
bool local_13 = false;
bool local_14 = false;
if (all(equal(c, vec4(0.0)))) {
return false;
}
if (!(!((c.z > 0.0)))) {
local_10 = !((c.w > 0.0));
} else {
local_10 = true;
}
bool _e19 = local_10;
if (!(_e19)) {
local_11 = (pt_1.x < c.x);
} else {
local_11 = true;
}
bool _e27 = local_11;
if (!(_e27)) {
local_12 = (pt_1.x >= (c.x + c.z));
} else {
local_12 = true;
}
bool _e37 = local_12;
if (!(_e37)) {
local_13 = (pt_1.y < c.y);
} else {
local_13 = true;
}
bool _e45 = local_13;
if (!(_e45)) {
local_14 = (pt_1.y >= (c.y + c.w));
} else {
local_14 = true;
}
bool _e55 = local_14;
return _e55;
}
float clip_coverage(ClipRect cr, vec2 pt_2, float aa) {
bool local_15 = false;
bool local_16 = false;
bool local_17 = false;
bool local_18 = false;
bool local_19 = false;
bool local_20 = false;
bool local_21 = false;
bool local_22 = false;
bool local_23 = false;
bool local_24 = false;
bool local_25 = false;
bool local_26 = false;
float d = 0.0;
bool local_27 = false;
bool local_28 = false;
bool local_29 = false;
bool local_30 = false;
bool local_31 = false;
bool local_32 = false;
bool local_33 = false;
bool local_34 = false;
vec4 c_2 = cr.rect;
if (all(equal(c_2, vec4(0.0)))) {
return 1.0;
}
float x0_ = c_2.x;
float y0_ = c_2.y;
float x1_ = (c_2.x + c_2.z);
float y1_ = (c_2.y + c_2.w);
if ((c_2.z > 0.0)) {
local_15 = (c_2.w > 0.0);
} else {
local_15 = false;
}
bool _e26 = local_15;
if (_e26) {
local_16 = (c_2.z < 1000000000.0);
} else {
local_16 = false;
}
bool _e33 = local_16;
if (_e33) {
local_17 = (c_2.w < 1000000000.0);
} else {
local_17 = false;
}
bool _e40 = local_17;
if (!(!(_e40))) {
if ((pt_2.x >= x0_)) {
local_19 = (pt_2.x <= x1_);
} else {
local_19 = false;
}
bool _e52 = local_19;
if (_e52) {
local_20 = (pt_2.y >= y0_);
} else {
local_20 = false;
}
bool _e58 = local_20;
if (_e58) {
local_21 = (pt_2.y <= y1_);
} else {
local_21 = false;
}
bool _e64 = local_21;
local_18 = !(_e64);
} else {
local_18 = true;
}
bool _e67 = local_18;
if (_e67) {
return 0.0;
}
if ((cr.radii.x > 0.01)) {
local_22 = (cr.radii.x < 1000000000.0);
} else {
local_22 = false;
}
bool _e82 = local_22;
float tl = (_e82 ? cr.radii.x : 0.0);
if ((cr.radii.y > 0.01)) {
local_23 = (cr.radii.y < 1000000000.0);
} else {
local_23 = false;
}
bool _e98 = local_23;
float tr = (_e98 ? cr.radii.y : 0.0);
if ((cr.radii.z > 0.01)) {
local_24 = (cr.radii.z < 1000000000.0);
} else {
local_24 = false;
}
bool _e114 = local_24;
float br = (_e114 ? cr.radii.z : 0.0);
if ((cr.radii.w > 0.01)) {
local_25 = (cr.radii.w < 1000000000.0);
} else {
local_25 = false;
}
bool _e130 = local_25;
float bl = (_e130 ? cr.radii.w : 0.0);
float max_r = max(max(tl, tr), max(br, bl));
if ((max_r <= 0.01)) {
if ((pt_2.x < x1_)) {
local_26 = (pt_2.y < y1_);
} else {
local_26 = false;
}
bool _e145 = local_26;
return (_e145 ? 1.0 : 0.0);
}
vec2 qbox = vec2(max((x0_ - pt_2.x), (pt_2.x - x1_)), max((y0_ - pt_2.y), (pt_2.y - y1_)));
d = (length(max(qbox, vec2(0.0))) + min(max(qbox.x, qbox.y), 0.0));
if ((tl > 0.0)) {
local_27 = (pt_2.x < (x0_ + tl));
} else {
local_27 = false;
}
bool _e179 = local_27;
if (_e179) {
local_28 = (pt_2.y < (y0_ + tl));
} else {
local_28 = false;
}
bool _e186 = local_28;
if (_e186) {
float _e187 = d;
d = max(_e187, (length((pt_2 - vec2((x0_ + tl), (y0_ + tl)))) - tl));
}
if ((tr > 0.0)) {
local_29 = (pt_2.x > (x1_ - tr));
} else {
local_29 = false;
}
bool _e203 = local_29;
if (_e203) {
local_30 = (pt_2.y < (y0_ + tr));
} else {
local_30 = false;
}
bool _e210 = local_30;
if (_e210) {
float _e211 = d;
d = max(_e211, (length((pt_2 - vec2((x1_ - tr), (y0_ + tr)))) - tr));
}
if ((br > 0.0)) {
local_31 = (pt_2.x > (x1_ - br));
} else {
local_31 = false;
}
bool _e227 = local_31;
if (_e227) {
local_32 = (pt_2.y > (y1_ - br));
} else {
local_32 = false;
}
bool _e234 = local_32;
if (_e234) {
float _e235 = d;
d = max(_e235, (length((pt_2 - vec2((x1_ - br), (y1_ - br)))) - br));
}
if ((bl > 0.0)) {
local_33 = (pt_2.x < (x0_ + bl));
} else {
local_33 = false;
}
bool _e251 = local_33;
if (_e251) {
local_34 = (pt_2.y > (y1_ - bl));
} else {
local_34 = false;
}
bool _e258 = local_34;
if (_e258) {
float _e259 = d;
d = max(_e259, (length((pt_2 - vec2((x0_ + bl), (y1_ - bl)))) - bl));
}
float _e267 = d;
return clamp((0.5 - (_e267 / (2.0 * aa))), 0.0, 1.0);
}
float poly_erf(float x) {
float s_1 = sign(x);
float a = abs(x);
float t = (1.0 / (1.0 + (0.3275911 * a)));
float y = (1.0 - ((((((((((1.0614054 * t) - 1.4531521) * t) + 1.4214138) * t) - 0.28449672) * t) + 0.2548296) * t) * exp((-(a) * a))));
return (s_1 * y);
}
float shadow_rounded_box(vec2 p, vec2 half_size, float r_1, float sigma, bool sharp) {
float corner_w = 0.0;
bool local_35 = false;
float s_2 = max((sigma * 0.5), 0.5);
float inv_s = (1.0 / (1.4142135 * s_2));
vec2 qa = abs(p);
if (sharp) {
float _e18 = poly_erf(((half_size.x - qa.x) * inv_s));
float _e23 = poly_erf(((half_size.x + qa.x) * inv_s));
float gx = (0.5 * (_e18 + _e23));
float _e31 = poly_erf(((half_size.y - qa.y) * inv_s));
float _e36 = poly_erf(((half_size.y + qa.y) * inv_s));
float gy = (0.5 * (_e31 + _e36));
return clamp((gx * gy), 0.0, 1.0);
}
float rad = clamp(r_1, 0.0, min(half_size.x, half_size.y));
vec2 q = (qa - (half_size - vec2(rad)));
vec2 qp = max(q, vec2(0.0));
float d_2 = ((length(qp) + min(max(q.x, q.y), 0.0)) - rad);
float _e64 = poly_erf((d_2 * inv_s));
float base = (0.5 * (1.0 - _e64));
float delta = (((3.0 * s_2) * s_2) / (2.0 * max(rad, 0.001)));
float _e81 = poly_erf(((d_2 + delta) * inv_s));
float arc = ((0.6666667 * base) + (0.3333333 * (0.5 * (1.0 - _e81))));
if ((q.x > 0.0)) {
local_35 = (q.y > 0.0);
} else {
local_35 = false;
}
bool _e100 = local_35;
if (_e100) {
corner_w = 1.0;
} else {
if ((q.y > 0.0)) {
corner_w = clamp((0.5 + (q.x * (0.5 / s_2))), 0.0, 1.0);
} else {
if ((q.x > 0.0)) {
corner_w = clamp((0.5 + (q.y * (0.5 / s_2))), 0.0, 1.0);
}
}
}
float _e126 = corner_w;
return clamp(mix(base, arc, _e126), 0.0, 1.0);
}
float sdf_rrect(vec2 p_1, vec2 half_size_1, float r_2, bool squircle) {
float outer = 0.0;
bool local_36 = false;
bool local_37 = false;
bool local_38 = false;
bool local_39 = false;
float min_half = min(half_size_1.x, half_size_1.y);
float rad_1 = min(r_2, min_half);
vec2 q_1 = (abs(p_1) - (half_size_1 - vec2(rad_1)));
vec2 qp_1 = max(q_1, vec2(0.0));
if (squircle) {
local_36 = (rad_1 > 1.5);
} else {
local_36 = false;
}
bool _e21 = local_36;
if (_e21) {
local_37 = (rad_1 < (min_half * 0.95));
} else {
local_37 = false;
}
bool _e28 = local_37;
if (_e28) {
local_38 = (qp_1.x > 0.0);
} else {
local_38 = false;
}
bool _e35 = local_38;
if (_e35) {
local_39 = (qp_1.y > 0.0);
} else {
local_39 = false;
}
bool _e42 = local_39;
if (_e42) {
float ratio = (rad_1 / max(min_half, 0.0001));
float exp_p = mix(2.7, 2.0, smoothstep(0.55, 0.95, ratio));
vec2 n = (qp_1 / vec2(rad_1));
outer = (pow((pow(n.x, exp_p) + pow(n.y, exp_p)), (1.0 / exp_p)) * rad_1);
} else {
outer = length(qp_1);
}
float _e64 = outer;
return ((_e64 + min(max(q_1.x, q_1.y), 0.0)) - rad_1);
}
float quad_corner_radius(vec2 p_2, vec4 r_3) {
vec2 pair = ((p_2.x > 0.0) ? r_3.yz : r_3.xw);
return max(((p_2.y > 0.0) ? pair.y : pair.x), 0.0);
}
float shadow_corner_radius(vec2 sp, vec4 r_4, float sigma_1) {
float s_3 = max((sigma_1 * 0.5), 0.5);
float tx = smoothstep(-(s_3), s_3, sp.x);
float ty = smoothstep(-(s_3), s_3, sp.y);
float top_r = mix(max(r_4.x, 0.0), max(r_4.y, 0.0), tx);
float bot_r = mix(max(r_4.w, 0.0), max(r_4.z, 0.0), tx);
return mix(top_r, bot_r, ty);
}
float ign_dither(vec2 pixel_pos) {
float n_1 = fract((52.982918 * fract(dot(pixel_pos, vec2(0.06711056, 0.00583715)))));
return ((n_1 - 0.5) / 255.0);
}
vec3 ign_dither_srgb(vec2 pixel_pos_1, vec4 premul) {
float _e2 = ign_dither(pixel_pos_1);
vec3 unpre = (premul.xyz / vec3(max(premul.w, 1e-6)));
vec3 slope = clamp((2.27488 * pow(max(unpre, vec3(0.0031308)), vec3(0.5833333))), vec3(0.07739938), vec3(1.0));
return max((premul.xyz + ((_e2 * slope) * premul.w)), vec3(0.0));
}
void main() {
QuadVOut in_ = QuadVOut(gl_FragCoord, _vs2fs_location0, _vs2fs_location1);
float clip_cov = 1.0;
float fill_cov = 0.0;
bool local = false;
vec3 hi = vec3(1.0);
vec4 col = vec4(0.0);
bool local_1 = false;
vec4 bc = vec4(0.0);
bool local_2 = false;
float ra = 0.0;
bool local_3 = false;
vec4 out_col = vec4(0.0);
bool local_4 = false;
bool local_5 = false;
vec4 bc_1 = vec4(0.0);
bool local_6 = false;
QuadInst _e2 = quad_at(in_.iid);
vec4 _e4 = f16x4_(_e2.fill);
float _e7 = _group_0_binding_0_fs.scale;
float aa_1 = (0.5 / max(_e7, 1.0));
vec2 _e14 = frag_pt(in_.pos.xy);
if (((_e2.flags & 32u) != 0u)) {
uint cslot = (_e2.flags >> 16u);
uint _e25 = clip_count();
if ((cslot >= _e25)) {
discard;
}
ClipRect _e27 = clip_at(cslot);
float _e28 = clip_coverage(_e27, _e14, aa_1);
clip_cov = _e28;
float _e29 = clip_cov;
if ((_e29 <= 0.0005)) {
discard;
}
} else {
bool _e33 = clipped(_e2.clip, _e14);
if (_e33) {
discard;
}
}
vec2 half_sz = (_e2.rect.zw * 0.5);
vec2 p_3 = (_e14 - (_e2.rect.xy + half_sz));
vec4 _e43 = f16x4_(_e2.radii);
float _e44 = quad_corner_radius(p_3, _e43);
float max_rad = max(max(_e43.x, _e43.y), max(_e43.z, _e43.w));
float _e57 = sdf_rrect(p_3, half_sz, _e44, ((_e2.flags & 1u) != 0u));
fill_cov = clamp((0.5 - (_e57 / (2.0 * aa_1))), 0.0, 1.0);
if ((max_rad <= 0.01)) {
float _e70 = sharp_fill_cov(_e2.rect, _e14);
fill_cov = _e70;
}
if ((_e2.kind == 1u)) {
float _e74 = fill_cov;
float _e75 = clip_cov;
float vc = (_e74 * _e75);
if ((vc <= 0.0005)) {
discard;
}
_fs2p_location0 = (_e4 * vc);
return;
}
if ((_e2.kind == 4u)) {
vec2 ur = (p_3 / max(half_sz, vec2(0.0001)));
float d2_ = dot(ur, ur);
if ((d2_ >= 1.0)) {
discard;
}
vec4 _e91 = f16x4_(_e2.shadow);
float s0_ = _e91.x;
float sigma_2 = ((s0_ > 0.01) ? s0_ : 0.45);
float k = (0.5 / (sigma_2 * sigma_2));
float edge = exp(-(k));
float fall = (clamp(((exp((-(k) * d2_)) - edge) / max((1.0 - edge), 1e-5)), 0.0, 1.0) * (1.0 - d2_));
float _e117 = clip_cov;
vec4 out_col_1 = (_e4 * (fall * _e117));
if ((out_col_1.w <= 0.0005)) {
discard;
}
vec3 _e125 = ign_dither_srgb(in_.pos.xy, out_col_1);
_fs2p_location0 = vec4(_e125, out_col_1.w);
return;
}
if (!((_e2.kind == 2u))) {
local = (_e2.kind == 3u);
} else {
local = true;
}
bool _e138 = local;
if (_e138) {
float _e139 = fill_cov;
if ((_e139 <= 0.0005)) {
discard;
}
vec4 _e143 = f16x4_(_e2.border);
vec4 _e145 = f16x4_(_e2.shadow);
vec4 _e147 = f16x4_(_e2.second_ink);
bool pill = (_e2.kind == 3u);
vec2 k_1 = min(vec2(max((max_rad * 1.25), 12.0)), max((half_sz * 0.85), vec2(2.0)));
vec2 d_pos = max((half_sz - p_3), vec2(0.0));
vec2 d_neg = max((half_sz + p_3), vec2(0.0));
vec2 raw_n = (exp((-(d_pos) / k_1)) - exp((-(d_neg) / k_1)));
vec2 n_2 = (raw_n / vec2(sqrt((dot(raw_n, raw_n) + 0.015))));
float top_light = clamp(-(n_2.y), 0.0, 1.0);
float bot_bounce = clamp(n_2.y, 0.0, 1.0);
float diag_tl = pow(clamp(dot(n_2, vec2(-0.6499675, -0.759962)), 0.0, 1.0), 2.1);
float diag_br = pow(clamp(dot(n_2, vec2(0.6499675, 0.759962)), 0.0, 1.0), 2.4);
if ((_e147.w > 0.0005)) {
vec3 unpre_1 = clamp((_e147.xyz / vec3(max(_e147.w, 0.0005))), vec3(0.0), vec3(1.0));
hi = (unpre_1 / vec3(max(max(unpre_1.x, unpre_1.y), max(unpre_1.z, 0.001))));
}
float _e236 = fill_cov;
col = (_e4 * _e236);
if ((_e145.z > 0.0005)) {
float wash_span = min((max(_e2.rect.w, 1.0) / 5.2), 6.0);
float _e261 = fill_cov;
float sheen = ((exp((-(max((_e14.y - _e2.rect.y), 0.0)) / wash_span)) * _e145.z) * _e261);
vec4 _e263 = col;
vec3 _e265 = hi;
float _e269 = col.w;
col = vec4((_e263.xyz + (_e265 * sheen)), clamp((_e269 + (sheen * 0.4)), 0.0, 1.0));
}
if ((_e143.z > 0.0005)) {
float _e291 = fill_cov;
float fresnel = (exp((-(max(-(_e57), 0.0)) / (max(_e143.y, 1.0) * 0.36))) * _e291);
float dir_w = (pill ? (0.45 + (0.65 * top_light)) : (((0.72 + (0.28 * top_light)) + (0.14 * bot_bounce)) + (_e145.y * ((0.25 * diag_tl) + (0.18 * diag_br)))));
float g = ((fresnel * _e143.z) * dir_w);
vec3 _e316 = hi;
vec4 gc = vec4((_e316 * g), clamp((g * 0.82), 0.0, 0.88));
vec4 _e324 = col;
col = (gc + (_e324 * (1.0 - gc.w)));
}
float _e330 = fill_cov;
float ring = clamp((_e330 - clamp((0.5 - ((_e57 + max(_e143.x, 0.5)) / (2.0 * aa_1))), 0.0, 1.0)), 0.0, 1.0);
if ((ring > 0.0005)) {
local_1 = (_e147.w > 0.0005);
} else {
local_1 = false;
}
bool _e355 = local_1;
if (_e355) {
float rim_w = (pill ? (0.3 + (0.85 * top_light)) : (((0.45 + (0.55 * top_light)) + (0.25 * bot_bounce)) + (_e145.x * ((0.35 * diag_tl) + (0.22 * diag_br)))));
bc = (_e147 * (ring * rim_w));
if (((_e2.flags & 16u) == 0u)) {
local_2 = (_e143.w > 0.0005);
} else {
local_2 = false;
}
bool _e390 = local_2;
if (_e390) {
float prism = ((_e143.w * ring) * (0.35 + (0.65 * (diag_tl + diag_br))));
vec3 disp = vec3(clamp(-(n_2.x), 0.0, 1.0), (clamp(abs(n_2.y), 0.0, 1.0) * 0.5), clamp(n_2.x, 0.0, 1.0));
vec4 _e416 = bc;
float _e423 = bc.w;
bc = vec4((_e416.xyz + (disp * (prism * 0.35))), _e423);
}
vec4 _e425 = bc;
vec4 _e426 = col;
float _e428 = bc.w;
col = (_e425 + (_e426 * (1.0 - clamp(_e428, 0.0, 1.0))));
}
vec4 _e436 = col;
float _e437 = clip_cov;
col = (_e436 * _e437);
float _e440 = col.w;
if ((_e440 <= 0.0005)) {
discard;
}
vec4 _e445 = col;
vec3 _e446 = ign_dither_srgb(in_.pos.xy, _e445);
float _e448 = col.w;
_fs2p_location0 = vec4(_e446, _e448);
return;
}
if ((_e2.kind == 5u)) {
float _e453 = fill_cov;
if ((_e453 <= 0.0005)) {
discard;
}
vec4 _e457 = f16x4_(_e2.shadow);
vec4 _e459 = f16x4_(_e2.border);
float tx_1 = clamp(((_e14.x - _e2.rect.x) / max(_e2.rect.z, 1.0)), 0.0, 1.0);
float ty_1 = clamp(((_e14.y - _e2.rect.y) / max(_e2.rect.w, 1.0)), 0.0, 1.0);
float t_1 = ((_e457.x > 0.5) ? ty_1 : tx_1);
vec4 _e489 = f16x4_(_e2.second_ink);
vec4 grad = mix(_e4, _e489, t_1);
if ((_e459.x > 0.01)) {
local_3 = (_e457.y > 0.001);
} else {
local_3 = false;
}
bool _e502 = local_3;
if (_e502) {
float _e503 = fill_cov;
float ring_1 = clamp((_e503 - clamp((0.5 - ((_e57 + _e459.x) / (2.0 * aa_1))), 0.0, 1.0)), 0.0, 1.0);
ra = clamp((_e457.y * ring_1), 0.0, 1.0);
}
float _e523 = ra;
float _e524 = ra;
float _e525 = ra;
float _e526 = ra;
float _e528 = fill_cov;
float _e529 = ra;
float _e535 = clip_cov;
vec4 gcol = ((vec4(_e523, _e524, _e525, _e526) + (grad * max((_e528 - _e529), 0.0))) * _e535);
if ((gcol.w <= 0.0005)) {
discard;
}
vec3 _e542 = ign_dither_srgb(in_.pos.xy, gcol);
_fs2p_location0 = vec4(_e542, gcol.w);
return;
}
vec4 _e549 = f16x4_(_e2.shadow);
if ((_e549.x > 0.01)) {
local_4 = (_e549.w > 0.001);
} else {
local_4 = false;
}
bool _e559 = local_4;
if (_e559) {
float _e562 = fill_cov;
local_5 = (_e562 < 1.0);
} else {
local_5 = false;
}
bool has_shadow = local_5;
if (has_shadow) {
vec2 sp_1 = (p_3 - vec2(0.0, _e549.y));
float _e572 = shadow_corner_radius(sp_1, _e43, _e549.x);
float _e576 = shadow_rounded_box(sp_1, half_sz, _e572, _e549.x, (max_rad <= 0.01));
out_col = vec4(0.0, 0.0, 0.0, (_e576 * _e549.w));
}
vec4 _e587 = f16x4_(_e2.border);
float bw = _e587.x;
vec4 _e590 = f16x4_(_e2.second_ink);
if ((bw > 0.01)) {
local_6 = (_e590.w > 0.001);
} else {
local_6 = false;
}
bool _e599 = local_6;
if (_e599) {
float inner_cov = clamp((0.5 - ((_e57 + bw) / (2.0 * aa_1))), 0.0, 1.0);
float _e609 = fill_cov;
bc_1 = (_e590 * clamp((_e609 - inner_cov), 0.0, 1.0));
}
vec4 _e615 = bc_1;
float _e616 = fill_cov;
float _e618 = bc_1.w;
vec4 quad_col = (_e615 + (_e4 * max((_e616 - _e618), 0.0)));
vec4 _e624 = out_col;
float _e625 = fill_cov;
out_col = (quad_col + (_e624 * (1.0 - _e625)));
vec4 _e630 = out_col;
float _e631 = clip_cov;
out_col = (_e630 * _e631);
float _e634 = out_col.w;
if ((_e634 <= 0.0005)) {
discard;
}
if (has_shadow) {
vec4 _e639 = out_col;
vec3 _e640 = ign_dither_srgb(in_.pos.xy, _e639);
float _e642 = out_col.w;
out_col = vec4(_e640, _e642);
}
vec4 _e644 = out_col;
_fs2p_location0 = _e644;
return;
}
`

export const tri_fs = `#version 300 es
precision highp float;
precision highp int;
struct ClipRect {
vec4 rect;
vec4 radii;
};
struct FrameUniforms {
vec2 viewport_pt;
float scale;
uint frame_ix;
};
struct TriVOut {
vec4 pos;
vec2 pt;
vec4 color;
uint clip_ix;
};
const uint WIDTH = 1024u;
uniform highp usampler2D _group_0_binding_3_fs;
layout(std140) uniform FrameUniforms_block_0Fragment { FrameUniforms _group_0_binding_0_fs; };
layout(std140) uniform type_6_block_1Fragment { vec2 _group_0_binding_9_fs; };
smooth in vec2 _vs2fs_location0;
smooth in vec4 _vs2fs_location1;
flat in uint _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;
ivec2 place(uint i) {
return ivec2(uvec2((i - WIDTH * (i / WIDTH)), (i / WIDTH)));
}
ClipRect clip_at(uint i_1) {
ivec2 _e4 = place((i_1 * 2u));
uvec4 _e6 = texelFetch(_group_0_binding_3_fs, _e4, 0);
ivec2 _e13 = place(((i_1 * 2u) + 1u));
uvec4 _e15 = texelFetch(_group_0_binding_3_fs, _e13, 0);
return ClipRect(uintBitsToFloat(_e6), uintBitsToFloat(_e15));
}
uint clip_count() {
uint _e2 = _group_0_binding_0_fs.frame_ix;
return _e2;
}
vec2 frag_pt(vec2 pos) {
float _e3 = _group_0_binding_0_fs.scale;
float s = max(_e3, 0.0001);
vec2 _e8 = _group_0_binding_0_fs.viewport_pt;
vec2 vp = max(_e8, vec2(1.0));
vec2 _e13 = _group_0_binding_9_fs;
vec2 px = max(_e13, vec2(1.0));
return mix(((pos * vp) / px), (pos / vec2(s)), equal(px, (vp * s)));
}
float clip_coverage(ClipRect cr, vec2 pt, float aa) {
bool local_1 = false;
bool local_2 = false;
bool local_3 = false;
bool local_4 = false;
bool local_5 = false;
bool local_6 = false;
bool local_7 = false;
bool local_8 = false;
bool local_9 = false;
bool local_10 = false;
bool local_11 = false;
bool local_12 = false;
float d = 0.0;
bool local_13 = false;
bool local_14 = false;
bool local_15 = false;
bool local_16 = false;
bool local_17 = false;
bool local_18 = false;
bool local_19 = false;
bool local_20 = false;
vec4 c = cr.rect;
if (all(equal(c, vec4(0.0)))) {
return 1.0;
}
float x0_ = c.x;
float y0_ = c.y;
float x1_ = (c.x + c.z);
float y1_ = (c.y + c.w);
if ((c.z > 0.0)) {
local_1 = (c.w > 0.0);
} else {
local_1 = false;
}
bool _e26 = local_1;
if (_e26) {
local_2 = (c.z < 1000000000.0);
} else {
local_2 = false;
}
bool _e33 = local_2;
if (_e33) {
local_3 = (c.w < 1000000000.0);
} else {
local_3 = false;
}
bool _e40 = local_3;
if (!(!(_e40))) {
if ((pt.x >= x0_)) {
local_5 = (pt.x <= x1_);
} else {
local_5 = false;
}
bool _e52 = local_5;
if (_e52) {
local_6 = (pt.y >= y0_);
} else {
local_6 = false;
}
bool _e58 = local_6;
if (_e58) {
local_7 = (pt.y <= y1_);
} else {
local_7 = false;
}
bool _e64 = local_7;
local_4 = !(_e64);
} else {
local_4 = true;
}
bool _e67 = local_4;
if (_e67) {
return 0.0;
}
if ((cr.radii.x > 0.01)) {
local_8 = (cr.radii.x < 1000000000.0);
} else {
local_8 = false;
}
bool _e82 = local_8;
float tl = (_e82 ? cr.radii.x : 0.0);
if ((cr.radii.y > 0.01)) {
local_9 = (cr.radii.y < 1000000000.0);
} else {
local_9 = false;
}
bool _e98 = local_9;
float tr = (_e98 ? cr.radii.y : 0.0);
if ((cr.radii.z > 0.01)) {
local_10 = (cr.radii.z < 1000000000.0);
} else {
local_10 = false;
}
bool _e114 = local_10;
float br = (_e114 ? cr.radii.z : 0.0);
if ((cr.radii.w > 0.01)) {
local_11 = (cr.radii.w < 1000000000.0);
} else {
local_11 = false;
}
bool _e130 = local_11;
float bl = (_e130 ? cr.radii.w : 0.0);
float max_r = max(max(tl, tr), max(br, bl));
if ((max_r <= 0.01)) {
if ((pt.x < x1_)) {
local_12 = (pt.y < y1_);
} else {
local_12 = false;
}
bool _e145 = local_12;
return (_e145 ? 1.0 : 0.0);
}
vec2 qbox = vec2(max((x0_ - pt.x), (pt.x - x1_)), max((y0_ - pt.y), (pt.y - y1_)));
d = (length(max(qbox, vec2(0.0))) + min(max(qbox.x, qbox.y), 0.0));
if ((tl > 0.0)) {
local_13 = (pt.x < (x0_ + tl));
} else {
local_13 = false;
}
bool _e179 = local_13;
if (_e179) {
local_14 = (pt.y < (y0_ + tl));
} else {
local_14 = false;
}
bool _e186 = local_14;
if (_e186) {
float _e187 = d;
d = max(_e187, (length((pt - vec2((x0_ + tl), (y0_ + tl)))) - tl));
}
if ((tr > 0.0)) {
local_15 = (pt.x > (x1_ - tr));
} else {
local_15 = false;
}
bool _e203 = local_15;
if (_e203) {
local_16 = (pt.y < (y0_ + tr));
} else {
local_16 = false;
}
bool _e210 = local_16;
if (_e210) {
float _e211 = d;
d = max(_e211, (length((pt - vec2((x1_ - tr), (y0_ + tr)))) - tr));
}
if ((br > 0.0)) {
local_17 = (pt.x > (x1_ - br));
} else {
local_17 = false;
}
bool _e227 = local_17;
if (_e227) {
local_18 = (pt.y > (y1_ - br));
} else {
local_18 = false;
}
bool _e234 = local_18;
if (_e234) {
float _e235 = d;
d = max(_e235, (length((pt - vec2((x1_ - br), (y1_ - br)))) - br));
}
if ((bl > 0.0)) {
local_19 = (pt.x < (x0_ + bl));
} else {
local_19 = false;
}
bool _e251 = local_19;
if (_e251) {
local_20 = (pt.y > (y1_ - bl));
} else {
local_20 = false;
}
bool _e258 = local_20;
if (_e258) {
float _e259 = d;
d = max(_e259, (length((pt - vec2((x0_ + bl), (y1_ - bl)))) - bl));
}
float _e267 = d;
return clamp((0.5 - (_e267 / (2.0 * aa))), 0.0, 1.0);
}
void main() {
TriVOut in_ = TriVOut(gl_FragCoord, _vs2fs_location0, _vs2fs_location1, _vs2fs_location2);
float clip_cov = 1.0;
bool local = false;
uint slot = (in_.clip_ix & 65535u);
if ((in_.clip_ix != 4294967295u)) {
uint _e11 = clip_count();
local = (slot < _e11);
} else {
local = false;
}
bool _e14 = local;
if (_e14) {
ClipRect _e15 = clip_at(slot);
vec2 _e18 = frag_pt(in_.pos.xy);
float _e21 = _group_0_binding_0_fs.scale;
float _e26 = clip_coverage(_e15, _e18, (0.5 / max(_e21, 1.0)));
clip_cov = _e26;
float _e27 = clip_cov;
if ((_e27 <= 0.0005)) {
discard;
}
}
float _e31 = clip_cov;
_fs2p_location0 = (in_.color * _e31);
return;
}
`

export const image_fs = `#version 300 es
precision highp float;
precision highp int;
struct ClipRect {
vec4 rect;
vec4 radii;
};
struct ImageInst {
vec4 rect;
vec4 clip;
vec4 uv;
uvec2 tint;
uint image;
uint flags;
};
struct FrameUniforms {
vec2 viewport_pt;
float scale;
uint frame_ix;
};
struct ImageVOut {
vec4 pos;
vec2 pt;
vec2 uv;
uint iid;
};
const uint WIDTH = 1024u;
uniform highp usampler2D _group_0_binding_3_fs;
uniform highp usampler2D _group_0_binding_5_fs;
layout(std140) uniform FrameUniforms_block_0Fragment { FrameUniforms _group_0_binding_0_fs; };
uniform highp sampler2D _group_1_binding_0_fs;
layout(std140) uniform type_6_block_1Fragment { vec2 _group_0_binding_9_fs; };
smooth in vec2 _vs2fs_location0;
smooth in vec2 _vs2fs_location1;
flat in uint _vs2fs_location2;
layout(location = 0) out vec4 _fs2p_location0;
ivec2 place(uint i) {
return ivec2(uvec2((i - WIDTH * (i / WIDTH)), (i / WIDTH)));
}
ClipRect clip_at(uint i_1) {
ivec2 _e4 = place((i_1 * 2u));
uvec4 _e6 = texelFetch(_group_0_binding_3_fs, _e4, 0);
ivec2 _e13 = place(((i_1 * 2u) + 1u));
uvec4 _e15 = texelFetch(_group_0_binding_3_fs, _e13, 0);
return ClipRect(uintBitsToFloat(_e6), uintBitsToFloat(_e15));
}
ImageInst image_at(uint i_2) {
ivec2 _e6 = place(((i_2 * 4u) + 3u));
uvec4 d_1 = texelFetch(_group_0_binding_5_fs, _e6, 0);
ivec2 _e12 = place((i_2 * 4u));
uvec4 _e14 = texelFetch(_group_0_binding_5_fs, _e12, 0);
ivec2 _e21 = place(((i_2 * 4u) + 1u));
uvec4 _e23 = texelFetch(_group_0_binding_5_fs, _e21, 0);
ivec2 _e30 = place(((i_2 * 4u) + 2u));
uvec4 _e32 = texelFetch(_group_0_binding_5_fs, _e30, 0);
return ImageInst(uintBitsToFloat(_e14), uintBitsToFloat(_e23), uintBitsToFloat(_e32), d_1.xy, d_1.z, d_1.w);
}
uint clip_count() {
uint _e2 = _group_0_binding_0_fs.frame_ix;
return _e2;
}
vec4 f16x4_(uvec2 v) {
return vec4(unpackHalf2x16(v.x), unpackHalf2x16(v.y));
}
vec2 frag_pt(vec2 pos) {
float _e3 = _group_0_binding_0_fs.scale;
float s = max(_e3, 0.0001);
vec2 _e8 = _group_0_binding_0_fs.viewport_pt;
vec2 vp = max(_e8, vec2(1.0));
vec2 _e13 = _group_0_binding_9_fs;
vec2 px = max(_e13, vec2(1.0));
return mix(((pos * vp) / px), (pos / vec2(s)), equal(px, (vp * s)));
}
bool clipped(vec4 c, vec2 pt) {
bool local = false;
bool local_1 = false;
bool local_2 = false;
bool local_3 = false;
bool local_4 = false;
if (all(equal(c, vec4(0.0)))) {
return false;
}
if (!(!((c.z > 0.0)))) {
local = !((c.w > 0.0));
} else {
local = true;
}
bool _e19 = local;
if (!(_e19)) {
local_1 = (pt.x < c.x);
} else {
local_1 = true;
}
bool _e27 = local_1;
if (!(_e27)) {
local_2 = (pt.x >= (c.x + c.z));
} else {
local_2 = true;
}
bool _e37 = local_2;
if (!(_e37)) {
local_3 = (pt.y < c.y);
} else {
local_3 = true;
}
bool _e45 = local_3;
if (!(_e45)) {
local_4 = (pt.y >= (c.y + c.w));
} else {
local_4 = true;
}
bool _e55 = local_4;
return _e55;
}
float clip_coverage(ClipRect cr, vec2 pt_1, float aa) {
bool local_5 = false;
bool local_6 = false;
bool local_7 = false;
bool local_8 = false;
bool local_9 = false;
bool local_10 = false;
bool local_11 = false;
bool local_12 = false;
bool local_13 = false;
bool local_14 = false;
bool local_15 = false;
bool local_16 = false;
float d = 0.0;
bool local_17 = false;
bool local_18 = false;
bool local_19 = false;
bool local_20 = false;
bool local_21 = false;
bool local_22 = false;
bool local_23 = false;
bool local_24 = false;
vec4 c_1 = cr.rect;
if (all(equal(c_1, vec4(0.0)))) {
return 1.0;
}
float x0_ = c_1.x;
float y0_ = c_1.y;
float x1_ = (c_1.x + c_1.z);
float y1_ = (c_1.y + c_1.w);
if ((c_1.z > 0.0)) {
local_5 = (c_1.w > 0.0);
} else {
local_5 = false;
}
bool _e26 = local_5;
if (_e26) {
local_6 = (c_1.z < 1000000000.0);
} else {
local_6 = false;
}
bool _e33 = local_6;
if (_e33) {
local_7 = (c_1.w < 1000000000.0);
} else {
local_7 = false;
}
bool _e40 = local_7;
if (!(!(_e40))) {
if ((pt_1.x >= x0_)) {
local_9 = (pt_1.x <= x1_);
} else {
local_9 = false;
}
bool _e52 = local_9;
if (_e52) {
local_10 = (pt_1.y >= y0_);
} else {
local_10 = false;
}
bool _e58 = local_10;
if (_e58) {
local_11 = (pt_1.y <= y1_);
} else {
local_11 = false;
}
bool _e64 = local_11;
local_8 = !(_e64);
} else {
local_8 = true;
}
bool _e67 = local_8;
if (_e67) {
return 0.0;
}
if ((cr.radii.x > 0.01)) {
local_12 = (cr.radii.x < 1000000000.0);
} else {
local_12 = false;
}
bool _e82 = local_12;
float tl = (_e82 ? cr.radii.x : 0.0);
if ((cr.radii.y > 0.01)) {
local_13 = (cr.radii.y < 1000000000.0);
} else {
local_13 = false;
}
bool _e98 = local_13;
float tr = (_e98 ? cr.radii.y : 0.0);
if ((cr.radii.z > 0.01)) {
local_14 = (cr.radii.z < 1000000000.0);
} else {
local_14 = false;
}
bool _e114 = local_14;
float br = (_e114 ? cr.radii.z : 0.0);
if ((cr.radii.w > 0.01)) {
local_15 = (cr.radii.w < 1000000000.0);
} else {
local_15 = false;
}
bool _e130 = local_15;
float bl = (_e130 ? cr.radii.w : 0.0);
float max_r = max(max(tl, tr), max(br, bl));
if ((max_r <= 0.01)) {
if ((pt_1.x < x1_)) {
local_16 = (pt_1.y < y1_);
} else {
local_16 = false;
}
bool _e145 = local_16;
return (_e145 ? 1.0 : 0.0);
}
vec2 qbox = vec2(max((x0_ - pt_1.x), (pt_1.x - x1_)), max((y0_ - pt_1.y), (pt_1.y - y1_)));
d = (length(max(qbox, vec2(0.0))) + min(max(qbox.x, qbox.y), 0.0));
if ((tl > 0.0)) {
local_17 = (pt_1.x < (x0_ + tl));
} else {
local_17 = false;
}
bool _e179 = local_17;
if (_e179) {
local_18 = (pt_1.y < (y0_ + tl));
} else {
local_18 = false;
}
bool _e186 = local_18;
if (_e186) {
float _e187 = d;
d = max(_e187, (length((pt_1 - vec2((x0_ + tl), (y0_ + tl)))) - tl));
}
if ((tr > 0.0)) {
local_19 = (pt_1.x > (x1_ - tr));
} else {
local_19 = false;
}
bool _e203 = local_19;
if (_e203) {
local_20 = (pt_1.y < (y0_ + tr));
} else {
local_20 = false;
}
bool _e210 = local_20;
if (_e210) {
float _e211 = d;
d = max(_e211, (length((pt_1 - vec2((x1_ - tr), (y0_ + tr)))) - tr));
}
if ((br > 0.0)) {
local_21 = (pt_1.x > (x1_ - br));
} else {
local_21 = false;
}
bool _e227 = local_21;
if (_e227) {
local_22 = (pt_1.y > (y1_ - br));
} else {
local_22 = false;
}
bool _e234 = local_22;
if (_e234) {
float _e235 = d;
d = max(_e235, (length((pt_1 - vec2((x1_ - br), (y1_ - br)))) - br));
}
if ((bl > 0.0)) {
local_23 = (pt_1.x < (x0_ + bl));
} else {
local_23 = false;
}
bool _e251 = local_23;
if (_e251) {
local_24 = (pt_1.y > (y1_ - bl));
} else {
local_24 = false;
}
bool _e258 = local_24;
if (_e258) {
float _e259 = d;
d = max(_e259, (length((pt_1 - vec2((x0_ + bl), (y1_ - bl)))) - bl));
}
float _e267 = d;
return clamp((0.5 - (_e267 / (2.0 * aa))), 0.0, 1.0);
}
void main() {
ImageVOut in_ = ImageVOut(gl_FragCoord, _vs2fs_location0, _vs2fs_location1, _vs2fs_location2);
float clip_cov = 1.0;
ImageInst _e2 = image_at(in_.iid);
vec2 _e7 = frag_pt(in_.pos.xy);
if (((_e2.flags & 32u) != 0u)) {
uint cslot = (_e2.flags >> 16u);
uint _e16 = clip_count();
if ((cslot >= _e16)) {
discard;
}
ClipRect _e18 = clip_at(cslot);
float _e21 = _group_0_binding_0_fs.scale;
float _e26 = clip_coverage(_e18, _e7, (0.5 / max(_e21, 1.0)));
clip_cov = _e26;
float _e27 = clip_cov;
if ((_e27 <= 0.0005)) {
discard;
}
} else {
bool _e31 = clipped(_e2.clip, _e7);
if (_e31) {
discard;
}
}
vec4 c_2 = textureLod(_group_1_binding_0_fs, vec2(in_.uv), 0.0);
vec4 _e43 = f16x4_(_e2.tint);
float _e45 = clip_cov;
vec4 out_col = ((vec4((c_2.xyz * c_2.w), c_2.w) * _e43) * _e45);
if ((out_col.w <= 0.0005)) {
discard;
}
_fs2p_location0 = out_col;
return;
}
`

export const stroke_fs = `#version 300 es
precision highp float;
precision highp int;
struct ClipRect {
vec4 rect;
vec4 radii;
};
struct StrokeInst {
vec4 ctrl;
vec4 end_w;
uvec2 arc;
uvec2 ink;
uvec4 info;
};
struct FrameUniforms {
vec2 viewport_pt;
float scale;
uint frame_ix;
};
struct StrokeVOut {
vec4 pos;
vec2 pt;
uint iid;
};
const uint WIDTH = 1024u;
uniform highp usampler2D _group_0_binding_3_fs;
uniform highp usampler2D _group_0_binding_4_fs;
layout(std140) uniform FrameUniforms_block_0Fragment { FrameUniforms _group_0_binding_0_fs; };
layout(std140) uniform type_8_block_1Fragment { vec2 _group_0_binding_9_fs; };
smooth in vec2 _vs2fs_location0;
flat in uint _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;
ivec2 place(uint i) {
return ivec2(uvec2((i - WIDTH * (i / WIDTH)), (i / WIDTH)));
}
ClipRect clip_at(uint i_1) {
ivec2 _e4 = place((i_1 * 2u));
uvec4 _e6 = texelFetch(_group_0_binding_3_fs, _e4, 0);
ivec2 _e13 = place(((i_1 * 2u) + 1u));
uvec4 _e15 = texelFetch(_group_0_binding_3_fs, _e13, 0);
return ClipRect(uintBitsToFloat(_e6), uintBitsToFloat(_e15));
}
StrokeInst stroke_at(uint i_2) {
ivec2 _e6 = place(((i_2 * 4u) + 2u));
uvec4 c = texelFetch(_group_0_binding_4_fs, _e6, 0);
ivec2 _e12 = place((i_2 * 4u));
uvec4 _e14 = texelFetch(_group_0_binding_4_fs, _e12, 0);
ivec2 _e21 = place(((i_2 * 4u) + 1u));
uvec4 _e23 = texelFetch(_group_0_binding_4_fs, _e21, 0);
ivec2 _e32 = place(((i_2 * 4u) + 3u));
uvec4 _e34 = texelFetch(_group_0_binding_4_fs, _e32, 0);
return StrokeInst(uintBitsToFloat(_e14), uintBitsToFloat(_e23), c.xy, c.zw, _e34);
}
uint clip_count() {
uint _e2 = _group_0_binding_0_fs.frame_ix;
return _e2;
}
vec4 f16x4_(uvec2 v) {
return vec4(unpackHalf2x16(v.x), unpackHalf2x16(v.y));
}
vec2 frag_pt(vec2 pos) {
float _e3 = _group_0_binding_0_fs.scale;
float s = max(_e3, 0.0001);
vec2 _e8 = _group_0_binding_0_fs.viewport_pt;
vec2 vp = max(_e8, vec2(1.0));
vec2 _e13 = _group_0_binding_9_fs;
vec2 px = max(_e13, vec2(1.0));
return mix(((pos * vp) / px), (pos / vec2(s)), equal(px, (vp * s)));
}
float clip_coverage(ClipRect cr, vec2 pt, float aa) {
bool local_10 = false;
bool local_11 = false;
bool local_12 = false;
bool local_13 = false;
bool local_14 = false;
bool local_15 = false;
bool local_16 = false;
bool local_17 = false;
bool local_18 = false;
bool local_19 = false;
bool local_20 = false;
bool local_21 = false;
float d_1 = 0.0;
bool local_22 = false;
bool local_23 = false;
bool local_24 = false;
bool local_25 = false;
bool local_26 = false;
bool local_27 = false;
bool local_28 = false;
bool local_29 = false;
vec4 c_1 = cr.rect;
if (all(equal(c_1, vec4(0.0)))) {
return 1.0;
}
float x0_ = c_1.x;
float y0_ = c_1.y;
float x1_ = (c_1.x + c_1.z);
float y1_ = (c_1.y + c_1.w);
if ((c_1.z > 0.0)) {
local_10 = (c_1.w > 0.0);
} else {
local_10 = false;
}
bool _e26 = local_10;
if (_e26) {
local_11 = (c_1.z < 1000000000.0);
} else {
local_11 = false;
}
bool _e33 = local_11;
if (_e33) {
local_12 = (c_1.w < 1000000000.0);
} else {
local_12 = false;
}
bool _e40 = local_12;
if (!(!(_e40))) {
if ((pt.x >= x0_)) {
local_14 = (pt.x <= x1_);
} else {
local_14 = false;
}
bool _e52 = local_14;
if (_e52) {
local_15 = (pt.y >= y0_);
} else {
local_15 = false;
}
bool _e58 = local_15;
if (_e58) {
local_16 = (pt.y <= y1_);
} else {
local_16 = false;
}
bool _e64 = local_16;
local_13 = !(_e64);
} else {
local_13 = true;
}
bool _e67 = local_13;
if (_e67) {
return 0.0;
}
if ((cr.radii.x > 0.01)) {
local_17 = (cr.radii.x < 1000000000.0);
} else {
local_17 = false;
}
bool _e82 = local_17;
float tl = (_e82 ? cr.radii.x : 0.0);
if ((cr.radii.y > 0.01)) {
local_18 = (cr.radii.y < 1000000000.0);
} else {
local_18 = false;
}
bool _e98 = local_18;
float tr = (_e98 ? cr.radii.y : 0.0);
if ((cr.radii.z > 0.01)) {
local_19 = (cr.radii.z < 1000000000.0);
} else {
local_19 = false;
}
bool _e114 = local_19;
float br = (_e114 ? cr.radii.z : 0.0);
if ((cr.radii.w > 0.01)) {
local_20 = (cr.radii.w < 1000000000.0);
} else {
local_20 = false;
}
bool _e130 = local_20;
float bl = (_e130 ? cr.radii.w : 0.0);
float max_r = max(max(tl, tr), max(br, bl));
if ((max_r <= 0.01)) {
if ((pt.x < x1_)) {
local_21 = (pt.y < y1_);
} else {
local_21 = false;
}
bool _e145 = local_21;
return (_e145 ? 1.0 : 0.0);
}
vec2 qbox = vec2(max((x0_ - pt.x), (pt.x - x1_)), max((y0_ - pt.y), (pt.y - y1_)));
d_1 = (length(max(qbox, vec2(0.0))) + min(max(qbox.x, qbox.y), 0.0));
if ((tl > 0.0)) {
local_22 = (pt.x < (x0_ + tl));
} else {
local_22 = false;
}
bool _e179 = local_22;
if (_e179) {
local_23 = (pt.y < (y0_ + tl));
} else {
local_23 = false;
}
bool _e186 = local_23;
if (_e186) {
float _e187 = d_1;
d_1 = max(_e187, (length((pt - vec2((x0_ + tl), (y0_ + tl)))) - tl));
}
if ((tr > 0.0)) {
local_24 = (pt.x > (x1_ - tr));
} else {
local_24 = false;
}
bool _e203 = local_24;
if (_e203) {
local_25 = (pt.y < (y0_ + tr));
} else {
local_25 = false;
}
bool _e210 = local_25;
if (_e210) {
float _e211 = d_1;
d_1 = max(_e211, (length((pt - vec2((x1_ - tr), (y0_ + tr)))) - tr));
}
if ((br > 0.0)) {
local_26 = (pt.x > (x1_ - br));
} else {
local_26 = false;
}
bool _e227 = local_26;
if (_e227) {
local_27 = (pt.y > (y1_ - br));
} else {
local_27 = false;
}
bool _e234 = local_27;
if (_e234) {
float _e235 = d_1;
d_1 = max(_e235, (length((pt - vec2((x1_ - br), (y1_ - br)))) - br));
}
if ((bl > 0.0)) {
local_28 = (pt.x < (x0_ + bl));
} else {
local_28 = false;
}
bool _e251 = local_28;
if (_e251) {
local_29 = (pt.y > (y1_ - bl));
} else {
local_29 = false;
}
bool _e258 = local_29;
if (_e258) {
float _e259 = d_1;
d_1 = max(_e259, (length((pt - vec2((x0_ + bl), (y1_ - bl)))) - bl));
}
float _e267 = d_1;
return clamp((0.5 - (_e267 / (2.0 * aa))), 0.0, 1.0);
}
float ign_dither(vec2 pixel_pos) {
float n = fract((52.982918 * fract(dot(pixel_pos, vec2(0.06711056, 0.00583715)))));
return ((n - 0.5) / 255.0);
}
vec3 ign_dither_srgb(vec2 pixel_pos_1, vec4 premul) {
float _e2 = ign_dither(pixel_pos_1);
vec3 unpre = (premul.xyz / vec3(max(premul.w, 1e-6)));
vec3 slope = clamp((2.27488 * pow(max(unpre, vec3(0.0031308)), vec3(0.5833333))), vec3(0.07739938), vec3(1.0));
return max((premul.xyz + ((_e2 * slope) * premul.w)), vec3(0.0));
}
vec2 bezier_at(vec2 p0_, vec2 p1_, vec2 p2_, float t_1) {
float m = (1.0 - t_1);
return ((((m * m) * p0_) + (((2.0 * m) * t_1) * p1_)) + ((t_1 * t_1) * p2_));
}
float bezier_t(vec2 p, vec2 p0_1, vec2 p1_1, vec2 p2_1) {
float t_2 = 0.5;
int i_3 = 0;
bool loop_init = true;
while(true) {
if (!loop_init) {
int _e37 = i_3;
i_3 = (_e37 + 1);
}
loop_init = false;
int _e8 = i_3;
if ((_e8 < 5)) {
} else {
break;
}
{
float _e11 = t_2;
float m_1 = (1.0 - _e11);
float _e18 = t_2;
vec2 db = (((2.0 * m_1) * (p1_1 - p0_1)) + ((2.0 * _e18) * (p2_1 - p1_1)));
float _e24 = t_2;
float _e25 = t_2;
vec2 _e26 = bezier_at(p0_1, p1_1, p2_1, _e25);
t_2 = clamp((_e24 - (dot((_e26 - p), db) / (dot(db, db) + 1e-5))), 0.0, 1.0);
}
}
float _e40 = t_2;
return _e40;
}
float bezier_speed_int(float x, float d2_, float eps) {
float lt = 0.0;
float r = sqrt(((x * x) + d2_));
if ((d2_ > eps)) {
lt = ((d2_ * sign(x)) * log(max(((abs(x) + r) / sqrt(d2_)), 1.0)));
}
float _e20 = lt;
return (0.5 * ((x * r) + _e20));
}
float bezier_arc_len(vec2 a, vec2 b, float t_3) {
float c2_ = dot(a, a);
float a2_ = dot(b, b);
if ((a2_ <= (0.0001 * c2_))) {
return (t_3 * length((a + ((0.5 * t_3) * b))));
}
float sa = sqrt(a2_);
float u0_ = (dot(a, b) / sa);
float u1_ = (u0_ + (sa * t_3));
float d2_1 = max((c2_ - (u0_ * u0_)), 0.0);
float eps_1 = (1e-10 * max(c2_, a2_));
float _e26 = bezier_speed_int(u1_, d2_1, eps_1);
float _e27 = bezier_speed_int(u0_, d2_1, eps_1);
return max(((_e26 - _e27) / sa), 0.0);
}
float bezier_t_for_s(vec2 a_1, vec2 b_1, float total, float s_norm) {
bool local_30 = false;
bool local_31 = false;
float lo = 0.0;
float hi = 1.0;
float t_4 = 0.0;
int i_4 = 0;
bool local_32 = false;
if (!((s_norm <= 0.0))) {
local_30 = (s_norm >= 1.0);
} else {
local_30 = true;
}
bool _e12 = local_30;
if (!(_e12)) {
local_31 = (total <= 1e-6);
} else {
local_31 = true;
}
bool _e19 = local_31;
if (_e19) {
return s_norm;
}
float goal = (s_norm * total);
t_4 = s_norm;
bool loop_init_1 = true;
while(true) {
if (!loop_init_1) {
int _e67 = i_4;
i_4 = (_e67 + 1);
}
loop_init_1 = false;
int _e28 = i_4;
if ((_e28 < 6)) {
} else {
break;
}
{
float _e31 = t_4;
float _e32 = bezier_arc_len(a_1, b_1, _e31);
float err = (_e32 - goal);
if ((abs(err) <= (1e-5 * total))) {
float _e38 = t_4;
return _e38;
}
if ((err < 0.0)) {
float _e41 = t_4;
lo = _e41;
} else {
float _e42 = t_4;
hi = _e42;
}
float _e43 = t_4;
float spd = length((a_1 + (_e43 * b_1)));
float _e47 = lo;
float _e48 = hi;
float mid = (0.5 * (_e47 + _e48));
float _e52 = t_4;
float cand = ((spd > 1e-5) ? (_e52 - (err / spd)) : mid);
float _e58 = lo;
if ((cand > _e58)) {
float _e62 = hi;
local_32 = (cand < _e62);
} else {
local_32 = false;
}
bool _e65 = local_32;
t_4 = (_e65 ? cand : mid);
}
}
float _e70 = t_4;
return _e70;
}
void main() {
StrokeVOut in_ = StrokeVOut(gl_FragCoord, _vs2fs_location0, _vs2fs_location1);
float clip_cov = 1.0;
bool local = false;
bool local_1 = false;
float d = 0.0;
float t = 0.0;
float ang = 0.0;
float rel = 0.0;
bool use_arc_len = false;
vec2 ba = vec2(0.0);
vec2 bb = vec2(0.0);
float bez_total = 0.0;
bool local_2 = false;
bool local_3 = false;
bool local_4 = false;
bool local_5 = false;
vec2 e0_ = vec2(0.0);
vec2 e1_ = vec2(0.0);
bool local_6 = false;
bool local_7 = false;
bool local_8 = false;
vec2 tg0_ = vec2(0.0);
bool local_9 = false;
vec2 tg1_ = vec2(0.0);
float fade = 1.0;
vec4 out_col = vec4(0.0);
StrokeInst _e2 = stroke_at(in_.iid);
float hw = _e2.end_w.z;
float len = _e2.end_w.w;
float _e9 = _group_0_binding_0_fs.scale;
float aa_1 = (0.75 / max(_e9, 1.0));
uint cix = _e2.info.x;
vec2 _e20 = frag_pt(in_.pos.xy);
if ((cix != 4294967295u)) {
uint _e25 = clip_count();
local = (cix < _e25);
} else {
local = false;
}
bool _e28 = local;
if (_e28) {
ClipRect _e29 = clip_at(cix);
float _e32 = _group_0_binding_0_fs.scale;
float _e37 = clip_coverage(_e29, _e20, (0.5 / max(_e32, 1.0)));
clip_cov = _e37;
float _e38 = clip_cov;
if ((_e38 <= 0.0005)) {
discard;
}
}
vec4 _e42 = f16x4_(_e2.arc);
float s0_ = _e42.x;
float s1_ = _e42.y;
float feather = _e42.z;
float period = _e42.w;
if (((_e2.info.z & 16u) != 0u)) {
local_1 = (period > 0.01);
} else {
local_1 = false;
}
bool dashed = local_1;
bool is_arc = (_e2.info.w == 2u);
float a0_ = _e2.ctrl.z;
float sweep = (_e2.ctrl.w - a0_);
if (is_arc) {
vec2 v_1 = (_e20 - _e2.ctrl.xy);
d = abs((length(v_1) - _e2.end_w.x));
ang = a0_;
if ((dot(v_1, v_1) >= 1e-12)) {
ang = atan(v_1.y, v_1.x);
}
float _e85 = ang;
rel = ((_e85 - a0_) - 6.2831855 * trunc((_e85 - a0_) / 6.2831855));
if ((sweep >= 0.0)) {
float _e92 = rel;
if ((_e92 < 0.0)) {
float _e95 = rel;
rel = (_e95 + 6.2831855);
}
} else {
float _e98 = rel;
if ((_e98 > 0.0)) {
float _e101 = rel;
rel = (_e101 - 6.2831855);
}
}
float _e104 = rel;
t = ((sweep == 0.0) ? 0.0 : (_e104 / sweep));
} else {
float _e116 = bezier_t(_e20, _e2.ctrl.xy, _e2.ctrl.zw, _e2.end_w.xy);
t = _e116;
float _e123 = t;
vec2 _e124 = bezier_at(_e2.ctrl.xy, _e2.ctrl.zw, _e2.end_w.xy, _e123);
d = length((_e20 - _e124));
}
float t_raw = t;
if (!(is_arc)) {
if (!((s0_ > 0.0))) {
local_3 = (s1_ < 1.0);
} else {
local_3 = true;
}
bool _e149 = local_3;
if (!(_e149)) {
local_4 = (feather > 0.01);
} else {
local_4 = true;
}
bool _e156 = local_4;
if (!(_e156)) {
local_5 = dashed;
} else {
local_5 = true;
}
bool _e161 = local_5;
local_2 = _e161;
} else {
local_2 = false;
}
bool _e163 = local_2;
if (_e163) {
vec2 p0_2 = _e2.ctrl.xy;
vec2 p1_2 = _e2.ctrl.zw;
vec2 p2_2 = _e2.end_w.xy;
ba = (p1_2 - p0_2);
bb = ((p0_2 - (2.0 * p1_2)) + p2_2);
vec2 _e175 = bb;
vec2 _e176 = bb;
vec2 _e178 = ba;
vec2 _e179 = ba;
if ((dot(_e175, _e176) > (0.0001 * dot(_e178, _e179)))) {
vec2 _e184 = ba;
vec2 _e185 = bb;
float _e187 = bezier_arc_len(_e184, _e185, 1.0);
bez_total = _e187;
float _e188 = bez_total;
if ((_e188 > 1e-6)) {
use_arc_len = true;
if ((t_raw <= 0.0)) {
t = 0.0;
} else {
if ((t_raw >= 1.0)) {
t = 1.0;
} else {
vec2 _e198 = ba;
vec2 _e199 = bb;
float _e200 = bezier_arc_len(_e198, _e199, t_raw);
float _e201 = bez_total;
t = clamp((_e200 / _e201), 0.0, 1.0);
}
}
}
}
}
if (((_e2.info.z & 1u) != 0u)) {
if (is_arc) {
float r_1 = _e2.end_w.x;
e0_ = (_e2.ctrl.xy + (r_1 * vec2(cos((a0_ + (sweep * s0_))), sin((a0_ + (sweep * s0_))))));
e1_ = (_e2.ctrl.xy + (r_1 * vec2(cos((a0_ + (sweep * s1_))), sin((a0_ + (sweep * s1_))))));
} else {
vec2 _e238 = ba;
vec2 _e239 = bb;
float _e240 = bez_total;
float _e241 = bezier_t_for_s(_e238, _e239, _e240, s0_);
bool _e242 = use_arc_len;
float t0_ = (_e242 ? _e241 : s0_);
vec2 _e244 = ba;
vec2 _e245 = bb;
float _e246 = bez_total;
float _e247 = bezier_t_for_s(_e244, _e245, _e246, s1_);
bool _e248 = use_arc_len;
float t1_ = (_e248 ? _e247 : s1_);
vec2 _e256 = bezier_at(_e2.ctrl.xy, _e2.ctrl.zw, _e2.end_w.xy, t0_);
e0_ = _e256;
vec2 _e263 = bezier_at(_e2.ctrl.xy, _e2.ctrl.zw, _e2.end_w.xy, t1_);
e1_ = _e263;
}
vec2 _e264 = e0_;
float d0_ = length((_e20 - _e264));
vec2 _e267 = e1_;
float d1_ = length((_e20 - _e267));
float cap_d = min(d0_, d1_);
float _e271 = t;
if (!((_e271 < s0_))) {
float _e276 = t;
local_6 = (_e276 > s1_);
} else {
local_6 = true;
}
bool _e279 = local_6;
if (_e279) {
if ((cap_d > (hw + aa_1))) {
discard;
}
d = cap_d;
t = ((d0_ <= d1_) ? s0_ : s1_);
} else {
float _e284 = d;
d = min(_e284, cap_d);
}
} else {
float _e286 = t;
if (!((_e286 < s0_))) {
float _e291 = t;
local_7 = (_e291 > s1_);
} else {
local_7 = true;
}
bool _e294 = local_7;
if (_e294) {
discard;
}
if (!(is_arc)) {
vec2 p0_3 = _e2.ctrl.xy;
vec2 p1_3 = _e2.ctrl.zw;
vec2 p2_3 = _e2.end_w.xy;
if ((s0_ <= 0.0)) {
local_8 = (t_raw <= 0.0);
} else {
local_8 = false;
}
bool _e309 = local_8;
if (_e309) {
tg0_ = (p1_3 - p0_3);
vec2 _e312 = tg0_;
vec2 _e313 = tg0_;
if ((dot(_e312, _e313) < 1e-8)) {
tg0_ = (p2_3 - p0_3);
}
vec2 _e319 = tg0_;
if ((dot((_e20 - p0_3), _e319) < 0.0)) {
discard;
}
}
if ((s1_ >= 1.0)) {
local_9 = (t_raw >= 1.0);
} else {
local_9 = false;
}
bool _e330 = local_9;
if (_e330) {
tg1_ = (p2_3 - p1_3);
vec2 _e333 = tg1_;
vec2 _e334 = tg1_;
if ((dot(_e333, _e334) < 1e-8)) {
tg1_ = (p2_3 - p0_3);
}
vec2 _e340 = tg1_;
if ((dot((_e20 - p2_3), _e340) > 0.0)) {
discard;
}
}
}
}
float _e347 = d;
float _e355 = clip_cov;
float cov = (clamp((((hw + (0.5 * aa_1)) - _e347) / max(aa_1, 0.0001)), 0.0, 1.0) * _e355);
if ((cov <= 0.002)) {
discard;
}
if ((feather > 0.01)) {
float _e365 = _group_0_binding_0_fs.scale;
float span = max((len * _e365), 0.001);
float _e369 = t;
fade = clamp((((_e369 - s0_) * span) / feather), 0.0, 1.0);
float _e376 = fade;
float _e377 = fade;
fade = (_e376 * _e377);
}
if (dashed) {
float duty = (float(_e2.info.y) / 255.0);
float _e384 = t;
if ((fract(((_e384 * len) / period)) > duty)) {
discard;
}
}
vec4 _e390 = f16x4_(_e2.ink);
float _e393 = fade;
float a_2 = ((_e390.w * cov) * _e393);
if ((a_2 <= 0.0005)) {
discard;
}
float _e399 = fade;
out_col = vec4(((_e390.xyz * cov) * _e399), a_2);
if ((feather > 0.01)) {
vec4 _e407 = out_col;
vec3 _e408 = ign_dither_srgb(in_.pos.xy, _e407);
out_col = vec4(_e408, a_2);
}
vec4 _e410 = out_col;
_fs2p_location0 = _e410;
return;
}
`

export const glyph_fs = `#version 300 es
precision highp float;
precision highp int;
struct ClipRect {
vec4 rect;
vec4 radii;
};
struct FrameUniforms {
vec2 viewport_pt;
float scale;
uint frame_ix;
};
struct GlyphVOut {
vec4 pos;
vec2 uv;
vec2 pt;
vec4 color;
uint clip_ix;
vec2 cell;
vec2 frac;
vec2 size;
};
const uint WIDTH = 1024u;
uniform highp usampler2D _group_0_binding_3_fs;
layout(std140) uniform FrameUniforms_block_0Fragment { FrameUniforms _group_0_binding_0_fs; };
uniform highp sampler2D _group_0_binding_6_fs;
layout(std140) uniform type_6_block_1Fragment { vec2 _group_0_binding_9_fs; };
smooth in vec2 _vs2fs_location0;
smooth in vec2 _vs2fs_location1;
flat in vec4 _vs2fs_location2;
flat in uint _vs2fs_location3;
smooth in vec2 _vs2fs_location4;
flat in vec2 _vs2fs_location5;
flat in vec2 _vs2fs_location6;
layout(location = 0) out vec4 _fs2p_location0;
ivec2 place(uint i) {
return ivec2(uvec2((i - WIDTH * (i / WIDTH)), (i / WIDTH)));
}
ClipRect clip_at(uint i_1) {
ivec2 _e4 = place((i_1 * 2u));
uvec4 _e6 = texelFetch(_group_0_binding_3_fs, _e4, 0);
ivec2 _e13 = place(((i_1 * 2u) + 1u));
uvec4 _e15 = texelFetch(_group_0_binding_3_fs, _e13, 0);
return ClipRect(uintBitsToFloat(_e6), uintBitsToFloat(_e15));
}
uint clip_count() {
uint _e2 = _group_0_binding_0_fs.frame_ix;
return _e2;
}
float txb_srgb_encode(float l) {
return ((l <= 0.0031308) ? (l * 12.92) : ((1.055 * pow(max(l, 0.0031308), 0.41666666)) - 0.055));
}
vec2 frag_pt(vec2 pos) {
float _e3 = _group_0_binding_0_fs.scale;
float s = max(_e3, 0.0001);
vec2 _e8 = _group_0_binding_0_fs.viewport_pt;
vec2 vp = max(_e8, vec2(1.0));
vec2 _e13 = _group_0_binding_9_fs;
vec2 px = max(_e13, vec2(1.0));
return mix(((pos * vp) / px), (pos / vec2(s)), equal(px, (vp * s)));
}
float clip_coverage(ClipRect cr, vec2 pt, float aa) {
bool local_1 = false;
bool local_2 = false;
bool local_3 = false;
bool local_4 = false;
bool local_5 = false;
bool local_6 = false;
bool local_7 = false;
bool local_8 = false;
bool local_9 = false;
bool local_10 = false;
bool local_11 = false;
bool local_12 = false;
float d = 0.0;
bool local_13 = false;
bool local_14 = false;
bool local_15 = false;
bool local_16 = false;
bool local_17 = false;
bool local_18 = false;
bool local_19 = false;
bool local_20 = false;
vec4 c_1 = cr.rect;
if (all(equal(c_1, vec4(0.0)))) {
return 1.0;
}
float x0_ = c_1.x;
float y0_ = c_1.y;
float x1_ = (c_1.x + c_1.z);
float y1_ = (c_1.y + c_1.w);
if ((c_1.z > 0.0)) {
local_1 = (c_1.w > 0.0);
} else {
local_1 = false;
}
bool _e26 = local_1;
if (_e26) {
local_2 = (c_1.z < 1000000000.0);
} else {
local_2 = false;
}
bool _e33 = local_2;
if (_e33) {
local_3 = (c_1.w < 1000000000.0);
} else {
local_3 = false;
}
bool _e40 = local_3;
if (!(!(_e40))) {
if ((pt.x >= x0_)) {
local_5 = (pt.x <= x1_);
} else {
local_5 = false;
}
bool _e52 = local_5;
if (_e52) {
local_6 = (pt.y >= y0_);
} else {
local_6 = false;
}
bool _e58 = local_6;
if (_e58) {
local_7 = (pt.y <= y1_);
} else {
local_7 = false;
}
bool _e64 = local_7;
local_4 = !(_e64);
} else {
local_4 = true;
}
bool _e67 = local_4;
if (_e67) {
return 0.0;
}
if ((cr.radii.x > 0.01)) {
local_8 = (cr.radii.x < 1000000000.0);
} else {
local_8 = false;
}
bool _e82 = local_8;
float tl = (_e82 ? cr.radii.x : 0.0);
if ((cr.radii.y > 0.01)) {
local_9 = (cr.radii.y < 1000000000.0);
} else {
local_9 = false;
}
bool _e98 = local_9;
float tr = (_e98 ? cr.radii.y : 0.0);
if ((cr.radii.z > 0.01)) {
local_10 = (cr.radii.z < 1000000000.0);
} else {
local_10 = false;
}
bool _e114 = local_10;
float br = (_e114 ? cr.radii.z : 0.0);
if ((cr.radii.w > 0.01)) {
local_11 = (cr.radii.w < 1000000000.0);
} else {
local_11 = false;
}
bool _e130 = local_11;
float bl = (_e130 ? cr.radii.w : 0.0);
float max_r = max(max(tl, tr), max(br, bl));
if ((max_r <= 0.01)) {
if ((pt.x < x1_)) {
local_12 = (pt.y < y1_);
} else {
local_12 = false;
}
bool _e145 = local_12;
return (_e145 ? 1.0 : 0.0);
}
vec2 qbox = vec2(max((x0_ - pt.x), (pt.x - x1_)), max((y0_ - pt.y), (pt.y - y1_)));
d = (length(max(qbox, vec2(0.0))) + min(max(qbox.x, qbox.y), 0.0));
if ((tl > 0.0)) {
local_13 = (pt.x < (x0_ + tl));
} else {
local_13 = false;
}
bool _e179 = local_13;
if (_e179) {
local_14 = (pt.y < (y0_ + tl));
} else {
local_14 = false;
}
bool _e186 = local_14;
if (_e186) {
float _e187 = d;
d = max(_e187, (length((pt - vec2((x0_ + tl), (y0_ + tl)))) - tl));
}
if ((tr > 0.0)) {
local_15 = (pt.x > (x1_ - tr));
} else {
local_15 = false;
}
bool _e203 = local_15;
if (_e203) {
local_16 = (pt.y < (y0_ + tr));
} else {
local_16 = false;
}
bool _e210 = local_16;
if (_e210) {
float _e211 = d;
d = max(_e211, (length((pt - vec2((x1_ - tr), (y0_ + tr)))) - tr));
}
if ((br > 0.0)) {
local_17 = (pt.x > (x1_ - br));
} else {
local_17 = false;
}
bool _e227 = local_17;
if (_e227) {
local_18 = (pt.y > (y1_ - br));
} else {
local_18 = false;
}
bool _e234 = local_18;
if (_e234) {
float _e235 = d;
d = max(_e235, (length((pt - vec2((x1_ - br), (y1_ - br)))) - br));
}
if ((bl > 0.0)) {
local_19 = (pt.x < (x0_ + bl));
} else {
local_19 = false;
}
bool _e251 = local_19;
if (_e251) {
local_20 = (pt.y > (y1_ - bl));
} else {
local_20 = false;
}
bool _e258 = local_20;
if (_e258) {
float _e259 = d;
d = max(_e259, (length((pt - vec2((x0_ + bl), (y1_ - bl)))) - bl));
}
float _e267 = d;
return clamp((0.5 - (_e267 / (2.0 * aa))), 0.0, 1.0);
}
float txb_srgb_decode(float c) {
return ((c <= 0.04045) ? (c / 12.92) : pow((max((c + 0.055), 0.09545) / 1.055), 2.4));
}
float txb_srgb_cov(float a, float ink_lin, float ink_srgb, float bg_srgb) {
float _e4 = txb_srgb_decode(bg_srgb);
float denom = (ink_lin - _e4);
if ((abs(denom) < 0.02)) {
return a;
}
float _e10 = txb_srgb_decode(mix(bg_srgb, ink_srgb, a));
return clamp(((_e10 - _e4) / denom), 0.0, 1.0);
}
float txb_text_coverage(float cov_1, float luminance, uint pol) {
float a_1 = clamp(cov_1, 0.0, 1.0);
float ink_lin_1 = clamp(luminance, 0.0, 1.0);
float _e9 = txb_srgb_encode(ink_lin_1);
if ((pol == 1u)) {
float _e13 = txb_srgb_cov(a_1, ink_lin_1, _e9, 0.94);
return _e13;
}
if ((pol == 2u)) {
float _e17 = txb_srgb_cov(a_1, ink_lin_1, _e9, 0.06);
return _e17;
}
float t = smoothstep(0.35, 0.65, _e9);
float _e22 = txb_srgb_cov(a_1, ink_lin_1, _e9, 0.94);
float _e24 = txb_srgb_cov(a_1, ink_lin_1, _e9, 0.06);
return mix(_e22, _e24, t);
}
void main() {
GlyphVOut in_ = GlyphVOut(gl_FragCoord, _vs2fs_location0, _vs2fs_location1, _vs2fs_location2, _vs2fs_location3, _vs2fs_location4, _vs2fs_location5, _vs2fs_location6);
float coverage_scale = 1.0;
float cov = 0.0;
bool local = false;
uint pol_1 = (in_.clip_ix >> 30u);
uint slot = (in_.clip_ix & 65535u);
uint _e9 = clip_count();
if ((slot < _e9)) {
vec2 _e13 = frag_pt(in_.pos.xy);
ClipRect _e14 = clip_at(slot);
float _e17 = _group_0_binding_0_fs.scale;
float _e22 = clip_coverage(_e14, _e13, (0.5 / max(_e17, 1.0)));
if ((_e22 <= 0.0005)) {
discard;
}
coverage_scale = _e22;
vec4 box = _e14.rect;
uint feather = ((in_.clip_ix >> 16u) & 16383u);
if ((feather != 0u)) {
float edge = min((_e13.y - box.y), ((box.y + box.w) - _e13.y));
float _e42 = coverage_scale;
coverage_scale = (_e42 * clamp((edge * (64.0 / float(feather))), 0.0, 1.0));
}
}
vec4 _e55 = textureLod(_group_0_binding_6_fs, vec2(in_.uv), 0.0);
cov = _e55.x;
if (!((in_.frac.x > 0.0))) {
local = (in_.frac.y > 0.0);
} else {
local = true;
}
bool _e70 = local;
if (_e70) {
vec2 texel = (vec2(1.0) / vec2(uvec2(textureSize(_group_0_binding_6_fs, 0).xy)));
vec2 here = step(in_.cell, in_.size);
vec2 back = step(vec2(1.0), in_.cell);
float _e84 = cov;
float c00_ = ((_e84 * here.x) * here.y);
vec4 _e97 = textureLod(_group_0_binding_6_fs, vec2((in_.uv - vec2(texel.x, 0.0))), 0.0);
float c10_ = ((_e97.x * back.x) * here.y);
vec4 _e111 = textureLod(_group_0_binding_6_fs, vec2((in_.uv - vec2(0.0, texel.y))), 0.0);
float c01_ = ((_e111.x * here.x) * back.y);
vec4 _e122 = textureLod(_group_0_binding_6_fs, vec2((in_.uv - texel)), 0.0);
float c11_ = ((_e122.x * back.x) * back.y);
cov = mix(mix(c00_, c10_, in_.frac.x), mix(c01_, c11_, in_.frac.x), in_.frac.y);
}
float _e137 = cov;
if ((_e137 <= 0.002)) {
discard;
}
vec4 lin = in_.color;
float alpha = max(lin.w, 1e-6);
float luminance_1 = clamp(dot((lin.xyz / vec3(alpha)), vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
float _e155 = cov;
float _e156 = txb_text_coverage(_e155, luminance_1, pol_1);
float _e157 = coverage_scale;
float boosted = (_e156 * _e157);
if ((boosted <= 0.002)) {
discard;
}
_fs2p_location0 = (lin * boosted);
return;
}
`

export const copy_fs = `#version 300 es
precision highp float;
precision highp int;
struct CoverOut {
vec4 pos;
vec2 uv;
};
const uint WIDTH = 1024u;
uniform highp sampler2D _group_1_binding_0_fs;
smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;
void main() {
CoverOut in_ = CoverOut(gl_FragCoord, _vs2fs_location0);
vec4 _e5 = textureLod(_group_1_binding_0_fs, vec2(in_.uv), 0.0);
_fs2p_location0 = _e5;
return;
}
`

export const blur_x_fs = `#version 300 es
precision highp float;
precision highp int;
struct FrameUniforms {
vec2 viewport_pt;
float scale;
uint frame_ix;
};
struct CoverOut {
vec4 pos;
vec2 uv;
};
const uint WIDTH = 1024u;
layout(std140) uniform FrameUniforms_block_0Fragment { FrameUniforms _group_0_binding_0_fs; };
uniform highp sampler2D _group_1_binding_0_fs;
smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;
vec4 blur(vec2 uv, vec2 along) {
float weights[5] = float[5](0.2042, 0.1802, 0.1238, 0.0663, 0.0276);
vec4 sum = vec4(0.0);
int i = 1;
float _e11 = _group_0_binding_0_fs.scale;
vec2 by_one = ((along * max(_e11, 1.0)) / vec2(uvec2(textureSize(_group_1_binding_0_fs, 0).xy)));
vec4 _e22 = textureLod(_group_1_binding_0_fs, vec2(uv), 0.0);
float _e24 = weights[0];
sum = (_e22 * _e24);
bool loop_init = true;
while(true) {
if (!loop_init) {
int _e53 = i;
i = (_e53 + 1);
}
loop_init = false;
int _e29 = i;
if ((_e29 < 5)) {
} else {
break;
}
{
int _e32 = i;
vec2 by = (by_one * float(_e32));
vec4 _e35 = sum;
vec4 _e40 = textureLod(_group_1_binding_0_fs, vec2((uv + by)), 0.0);
vec4 _e45 = textureLod(_group_1_binding_0_fs, vec2((uv - by)), 0.0);
int _e47 = i;
float _e49 = weights[_e47];
sum = (_e35 + ((_e40 + _e45) * _e49));
}
}
vec4 _e55 = sum;
return _e55;
}
void main() {
CoverOut in_ = CoverOut(gl_FragCoord, _vs2fs_location0);
vec4 _e5 = blur(in_.uv, vec2(1.0, 0.0));
_fs2p_location0 = _e5;
return;
}
`

export const blur_y_fs = `#version 300 es
precision highp float;
precision highp int;
struct FrameUniforms {
vec2 viewport_pt;
float scale;
uint frame_ix;
};
struct CoverOut {
vec4 pos;
vec2 uv;
};
const uint WIDTH = 1024u;
layout(std140) uniform FrameUniforms_block_0Fragment { FrameUniforms _group_0_binding_0_fs; };
uniform highp sampler2D _group_1_binding_0_fs;
smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;
vec4 blur(vec2 uv, vec2 along) {
float weights[5] = float[5](0.2042, 0.1802, 0.1238, 0.0663, 0.0276);
vec4 sum = vec4(0.0);
int i = 1;
float _e11 = _group_0_binding_0_fs.scale;
vec2 by_one = ((along * max(_e11, 1.0)) / vec2(uvec2(textureSize(_group_1_binding_0_fs, 0).xy)));
vec4 _e22 = textureLod(_group_1_binding_0_fs, vec2(uv), 0.0);
float _e24 = weights[0];
sum = (_e22 * _e24);
bool loop_init = true;
while(true) {
if (!loop_init) {
int _e53 = i;
i = (_e53 + 1);
}
loop_init = false;
int _e29 = i;
if ((_e29 < 5)) {
} else {
break;
}
{
int _e32 = i;
vec2 by = (by_one * float(_e32));
vec4 _e35 = sum;
vec4 _e40 = textureLod(_group_1_binding_0_fs, vec2((uv + by)), 0.0);
vec4 _e45 = textureLod(_group_1_binding_0_fs, vec2((uv - by)), 0.0);
int _e47 = i;
float _e49 = weights[_e47];
sum = (_e35 + ((_e40 + _e45) * _e49));
}
}
vec4 _e55 = sum;
return _e55;
}
void main() {
CoverOut in_ = CoverOut(gl_FragCoord, _vs2fs_location0);
vec4 _e5 = blur(in_.uv, vec2(0.0, 1.0));
_fs2p_location0 = _e5;
return;
}
`

export const frost_fs = `#version 300 es
precision highp float;
precision highp int;
struct QuadInst {
vec4 rect;
vec4 clip;
uint kind;
uint flags;
uvec2 radii;
uvec2 border;
uvec2 fill;
uvec2 second_ink;
uvec2 shadow;
};
struct ClipRect {
vec4 rect;
vec4 radii;
};
struct FrameUniforms {
vec2 viewport_pt;
float scale;
uint frame_ix;
};
struct QuadVOut {
vec4 pos;
vec2 pt;
uint iid;
};
const uint WIDTH = 1024u;
uniform highp usampler2D _group_0_binding_1_fs;
uniform highp usampler2D _group_0_binding_3_fs;
layout(std140) uniform FrameUniforms_block_0Fragment { FrameUniforms _group_0_binding_0_fs; };
uniform highp sampler2D _group_1_binding_0_fs;
layout(std140) uniform type_6_block_1Fragment { vec2 _group_0_binding_9_fs; };
smooth in vec2 _vs2fs_location0;
flat in uint _vs2fs_location1;
layout(location = 0) out vec4 _fs2p_location0;
ivec2 place(uint i) {
return ivec2(uvec2((i - WIDTH * (i / WIDTH)), (i / WIDTH)));
}
QuadInst quad_at(uint i_1) {
ivec2 _e6 = place(((i_1 * 5u) + 2u));
uvec4 c_1 = texelFetch(_group_0_binding_1_fs, _e6, 0);
ivec2 _e14 = place(((i_1 * 5u) + 3u));
uvec4 d_1 = texelFetch(_group_0_binding_1_fs, _e14, 0);
ivec2 _e22 = place(((i_1 * 5u) + 4u));
uvec4 e = texelFetch(_group_0_binding_1_fs, _e22, 0);
ivec2 _e28 = place((i_1 * 5u));
uvec4 _e30 = texelFetch(_group_0_binding_1_fs, _e28, 0);
ivec2 _e37 = place(((i_1 * 5u) + 1u));
uvec4 _e39 = texelFetch(_group_0_binding_1_fs, _e37, 0);
return QuadInst(uintBitsToFloat(_e30), uintBitsToFloat(_e39), c_1.x, c_1.y, c_1.zw, d_1.xy, d_1.zw, e.xy, e.zw);
}
ClipRect clip_at(uint i_2) {
ivec2 _e4 = place((i_2 * 2u));
uvec4 _e6 = texelFetch(_group_0_binding_3_fs, _e4, 0);
ivec2 _e13 = place(((i_2 * 2u) + 1u));
uvec4 _e15 = texelFetch(_group_0_binding_3_fs, _e13, 0);
return ClipRect(uintBitsToFloat(_e6), uintBitsToFloat(_e15));
}
uint clip_count() {
uint _e2 = _group_0_binding_0_fs.frame_ix;
return _e2;
}
vec4 f16x4_(uvec2 v) {
return vec4(unpackHalf2x16(v.x), unpackHalf2x16(v.y));
}
vec2 frag_pt(vec2 pos) {
float _e3 = _group_0_binding_0_fs.scale;
float s = max(_e3, 0.0001);
vec2 _e8 = _group_0_binding_0_fs.viewport_pt;
vec2 vp = max(_e8, vec2(1.0));
vec2 _e13 = _group_0_binding_9_fs;
vec2 px = max(_e13, vec2(1.0));
return mix(((pos * vp) / px), (pos / vec2(s)), equal(px, (vp * s)));
}
bool clipped(vec4 c, vec2 pt) {
bool local = false;
bool local_1 = false;
bool local_2 = false;
bool local_3 = false;
bool local_4 = false;
if (all(equal(c, vec4(0.0)))) {
return false;
}
if (!(!((c.z > 0.0)))) {
local = !((c.w > 0.0));
} else {
local = true;
}
bool _e19 = local;
if (!(_e19)) {
local_1 = (pt.x < c.x);
} else {
local_1 = true;
}
bool _e27 = local_1;
if (!(_e27)) {
local_2 = (pt.x >= (c.x + c.z));
} else {
local_2 = true;
}
bool _e37 = local_2;
if (!(_e37)) {
local_3 = (pt.y < c.y);
} else {
local_3 = true;
}
bool _e45 = local_3;
if (!(_e45)) {
local_4 = (pt.y >= (c.y + c.w));
} else {
local_4 = true;
}
bool _e55 = local_4;
return _e55;
}
float clip_coverage(ClipRect cr, vec2 pt_1, float aa) {
bool local_5 = false;
bool local_6 = false;
bool local_7 = false;
bool local_8 = false;
bool local_9 = false;
bool local_10 = false;
bool local_11 = false;
bool local_12 = false;
bool local_13 = false;
bool local_14 = false;
bool local_15 = false;
bool local_16 = false;
float d = 0.0;
bool local_17 = false;
bool local_18 = false;
bool local_19 = false;
bool local_20 = false;
bool local_21 = false;
bool local_22 = false;
bool local_23 = false;
bool local_24 = false;
vec4 c_2 = cr.rect;
if (all(equal(c_2, vec4(0.0)))) {
return 1.0;
}
float x0_ = c_2.x;
float y0_ = c_2.y;
float x1_ = (c_2.x + c_2.z);
float y1_ = (c_2.y + c_2.w);
if ((c_2.z > 0.0)) {
local_5 = (c_2.w > 0.0);
} else {
local_5 = false;
}
bool _e26 = local_5;
if (_e26) {
local_6 = (c_2.z < 1000000000.0);
} else {
local_6 = false;
}
bool _e33 = local_6;
if (_e33) {
local_7 = (c_2.w < 1000000000.0);
} else {
local_7 = false;
}
bool _e40 = local_7;
if (!(!(_e40))) {
if ((pt_1.x >= x0_)) {
local_9 = (pt_1.x <= x1_);
} else {
local_9 = false;
}
bool _e52 = local_9;
if (_e52) {
local_10 = (pt_1.y >= y0_);
} else {
local_10 = false;
}
bool _e58 = local_10;
if (_e58) {
local_11 = (pt_1.y <= y1_);
} else {
local_11 = false;
}
bool _e64 = local_11;
local_8 = !(_e64);
} else {
local_8 = true;
}
bool _e67 = local_8;
if (_e67) {
return 0.0;
}
if ((cr.radii.x > 0.01)) {
local_12 = (cr.radii.x < 1000000000.0);
} else {
local_12 = false;
}
bool _e82 = local_12;
float tl = (_e82 ? cr.radii.x : 0.0);
if ((cr.radii.y > 0.01)) {
local_13 = (cr.radii.y < 1000000000.0);
} else {
local_13 = false;
}
bool _e98 = local_13;
float tr = (_e98 ? cr.radii.y : 0.0);
if ((cr.radii.z > 0.01)) {
local_14 = (cr.radii.z < 1000000000.0);
} else {
local_14 = false;
}
bool _e114 = local_14;
float br = (_e114 ? cr.radii.z : 0.0);
if ((cr.radii.w > 0.01)) {
local_15 = (cr.radii.w < 1000000000.0);
} else {
local_15 = false;
}
bool _e130 = local_15;
float bl = (_e130 ? cr.radii.w : 0.0);
float max_r = max(max(tl, tr), max(br, bl));
if ((max_r <= 0.01)) {
if ((pt_1.x < x1_)) {
local_16 = (pt_1.y < y1_);
} else {
local_16 = false;
}
bool _e145 = local_16;
return (_e145 ? 1.0 : 0.0);
}
vec2 qbox = vec2(max((x0_ - pt_1.x), (pt_1.x - x1_)), max((y0_ - pt_1.y), (pt_1.y - y1_)));
d = (length(max(qbox, vec2(0.0))) + min(max(qbox.x, qbox.y), 0.0));
if ((tl > 0.0)) {
local_17 = (pt_1.x < (x0_ + tl));
} else {
local_17 = false;
}
bool _e179 = local_17;
if (_e179) {
local_18 = (pt_1.y < (y0_ + tl));
} else {
local_18 = false;
}
bool _e186 = local_18;
if (_e186) {
float _e187 = d;
d = max(_e187, (length((pt_1 - vec2((x0_ + tl), (y0_ + tl)))) - tl));
}
if ((tr > 0.0)) {
local_19 = (pt_1.x > (x1_ - tr));
} else {
local_19 = false;
}
bool _e203 = local_19;
if (_e203) {
local_20 = (pt_1.y < (y0_ + tr));
} else {
local_20 = false;
}
bool _e210 = local_20;
if (_e210) {
float _e211 = d;
d = max(_e211, (length((pt_1 - vec2((x1_ - tr), (y0_ + tr)))) - tr));
}
if ((br > 0.0)) {
local_21 = (pt_1.x > (x1_ - br));
} else {
local_21 = false;
}
bool _e227 = local_21;
if (_e227) {
local_22 = (pt_1.y > (y1_ - br));
} else {
local_22 = false;
}
bool _e234 = local_22;
if (_e234) {
float _e235 = d;
d = max(_e235, (length((pt_1 - vec2((x1_ - br), (y1_ - br)))) - br));
}
if ((bl > 0.0)) {
local_23 = (pt_1.x < (x0_ + bl));
} else {
local_23 = false;
}
bool _e251 = local_23;
if (_e251) {
local_24 = (pt_1.y > (y1_ - bl));
} else {
local_24 = false;
}
bool _e258 = local_24;
if (_e258) {
float _e259 = d;
d = max(_e259, (length((pt_1 - vec2((x0_ + bl), (y1_ - bl)))) - bl));
}
float _e267 = d;
return clamp((0.5 - (_e267 / (2.0 * aa))), 0.0, 1.0);
}
float sdf_rrect(vec2 p, vec2 half_size, float r, bool squircle) {
float outer = 0.0;
bool local_25 = false;
bool local_26 = false;
bool local_27 = false;
bool local_28 = false;
float min_half = min(half_size.x, half_size.y);
float rad = min(r, min_half);
vec2 q = (abs(p) - (half_size - vec2(rad)));
vec2 qp = max(q, vec2(0.0));
if (squircle) {
local_25 = (rad > 1.5);
} else {
local_25 = false;
}
bool _e21 = local_25;
if (_e21) {
local_26 = (rad < (min_half * 0.95));
} else {
local_26 = false;
}
bool _e28 = local_26;
if (_e28) {
local_27 = (qp.x > 0.0);
} else {
local_27 = false;
}
bool _e35 = local_27;
if (_e35) {
local_28 = (qp.y > 0.0);
} else {
local_28 = false;
}
bool _e42 = local_28;
if (_e42) {
float ratio = (rad / max(min_half, 0.0001));
float exp_p = mix(2.7, 2.0, smoothstep(0.55, 0.95, ratio));
vec2 n = (qp / vec2(rad));
outer = (pow((pow(n.x, exp_p) + pow(n.y, exp_p)), (1.0 / exp_p)) * rad);
} else {
outer = length(qp);
}
float _e64 = outer;
return ((_e64 + min(max(q.x, q.y), 0.0)) - rad);
}
float quad_corner_radius(vec2 p_1, vec4 r_1) {
vec2 pair = ((p_1.x > 0.0) ? r_1.yz : r_1.xw);
return max(((p_1.y > 0.0) ? pair.y : pair.x), 0.0);
}
void main() {
QuadVOut in_ = QuadVOut(gl_FragCoord, _vs2fs_location0, _vs2fs_location1);
float shown = 0.0;
QuadInst _e2 = quad_at(in_.iid);
float _e5 = _group_0_binding_0_fs.scale;
float aa_1 = (0.5 / max(_e5, 1.0));
vec2 _e12 = frag_pt(in_.pos.xy);
vec4 _e14 = f16x4_(_e2.border);
shown = clamp(_e14.w, 0.0, 1.0);
if (((_e2.flags & 32u) != 0u)) {
uint slot = (_e2.flags >> 16u);
uint _e28 = clip_count();
if ((slot >= _e28)) {
discard;
}
float _e30 = shown;
ClipRect _e31 = clip_at(slot);
float _e32 = clip_coverage(_e31, _e12, aa_1);
shown = (_e30 * _e32);
} else {
bool _e35 = clipped(_e2.clip, _e12);
if (_e35) {
discard;
}
}
vec2 half_size_1 = (_e2.rect.zw * 0.5);
vec2 p_2 = (_e12 - (_e2.rect.xy + half_size_1));
vec4 _e45 = f16x4_(_e2.radii);
float _e46 = quad_corner_radius(p_2, _e45);
float _e52 = sdf_rrect(p_2, half_size_1, _e46, ((_e2.flags & 1u) != 0u));
float _e53 = shown;
shown = (_e53 * clamp((0.5 - (_e52 / (2.0 * aa_1))), 0.0, 1.0));
vec2 _e68 = _group_0_binding_9_fs;
vec4 blurred = textureLod(_group_1_binding_0_fs, vec2((in_.pos.xy / max(_e68, vec2(1.0)))), 0.0);
float _e76 = shown;
float _e78 = shown;
_fs2p_location0 = vec4((blurred.xyz * _e76), _e78);
return;
}
`

export const present_fs = `#version 300 es
precision highp float;
precision highp int;
struct CoverOut {
vec4 pos;
vec2 uv;
};
const uint WIDTH = 1024u;
uniform highp sampler2D _group_1_binding_0_fs;
smooth in vec2 _vs2fs_location0;
layout(location = 0) out vec4 _fs2p_location0;
float txb_srgb_encode(float l) {
return ((l <= 0.0031308) ? (l * 12.92) : ((1.055 * pow(max(l, 0.0031308), 0.41666666)) - 0.055));
}
void main() {
CoverOut in_ = CoverOut(gl_FragCoord, _vs2fs_location0);
vec4 _e11 = textureLod(_group_1_binding_0_fs, vec2(vec2(in_.uv.x, (1.0 - in_.uv.y))), 0.0);
vec3 c = _e11.xyz;
float _e14 = txb_srgb_encode(c.x);
float _e16 = txb_srgb_encode(c.y);
float _e18 = txb_srgb_encode(c.z);
_fs2p_location0 = vec4(_e14, _e16, _e18, 1.0);
return;
}
`
