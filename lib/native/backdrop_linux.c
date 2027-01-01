// Shows the blurred desktop through parts of a window on Linux.
//
// `ui` can make floating panels see-through, but not normal windows, so this file defines some of the
// functions it calls and passes them on with small changes. Compositors do the blur. On Wayland,
// window_linux.c asks for it. On X11, KWin reads a property of the window.
#define _GNU_SOURCE
#include "backdrop_linux.h"

#if defined(__linux__) && defined(__has_include)
#if __has_include(<webgpu/webgpu.h>) && __has_include(<xcb/xcb.h>)
#define HAS_BACKDROP 1
#endif
#endif

_Thread_local bool bloodyui_shows_desktop;

#ifdef HAS_BACKDROP
#include <dlfcn.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <webgpu/webgpu.h>
#include <xcb/xcb.h>

static const char blur_property[] = "_KDE_NET_WM_BLUR_BEHIND_REGION";

typedef struct Backdrop {
    WGPUSurface surface;
    uint64_t host; // the window of `ui`, or 0 until its first frame
    void *wayland; // its `wl_surface`, or NULL on X11
    xcb_connection_t *xcb;
    xcb_window_t window;
    xcb_atom_t property; // 0 when the window can't be see-through
    WGPUSurfaceConfiguration config;
    WGPUTextureFormat view_format;
    WGPUCompositeAlphaMode see_through; // the mode for it, or `Auto` when there is none
    bool is_see_through;
    BlurRect shown[MAX_BLUR_RECTS];
    uint32_t shown_count;
    struct Backdrop *next;
} Backdrop;

// `ui` opens a window and draws it on one thread.
static _Thread_local Backdrop *backdrops;
static _Thread_local BlurRect wanted[MAX_BLUR_RECTS];
static _Thread_local uint32_t wanted_count;
// The last X11 window with an alpha channel, whose surface comes next.
static _Thread_local xcb_window_t alpha_window;
static _Thread_local xcb_atom_t alpha_property;

// The function that this file's one of the same name stands in for.
#define REAL(name) \
    static __typeof__(&name) real; \
    if (!real) real = (__typeof__(&name))dlsym(RTLD_NEXT, #name); \
    if (!real) abort()

// The atom of `blur_property` if KWin announces that it blurs, which it does on the root window.
static xcb_atom_t announced_blur(xcb_connection_t *xcb, xcb_window_t root) {
    xcb_intern_atom_reply_t *atom = xcb_intern_atom_reply(
        xcb, xcb_intern_atom(xcb, 1, sizeof blur_property - 1, blur_property), NULL
    );
    xcb_atom_t property = atom ? atom->atom : XCB_ATOM_NONE;
    free(atom);
    if (property == XCB_ATOM_NONE) return XCB_ATOM_NONE;
    xcb_list_properties_reply_t *list = xcb_list_properties_reply(xcb, xcb_list_properties(xcb, root), NULL);
    bool is_there = false;
    if (list) {
        const xcb_atom_t *atoms = xcb_list_properties_atoms(list);
        for (int i = 0; i < xcb_list_properties_atoms_length(list); i++) is_there |= atoms[i] == property;
    }
    free(list);
    return is_there ? property : XCB_ATOM_NONE;
}

static xcb_visualid_t alpha_visual(xcb_connection_t *xcb, xcb_window_t root) {
    for (xcb_screen_iterator_t s = xcb_setup_roots_iterator(xcb_get_setup(xcb)); s.rem; xcb_screen_next(&s)) {
        if (s.data->root != root) continue;
        for (xcb_depth_iterator_t d = xcb_screen_allowed_depths_iterator(s.data); d.rem; xcb_depth_next(&d)) {
            if (d.data->depth != 32) continue;
            for (xcb_visualtype_iterator_t v = xcb_depth_visuals_iterator(d.data); v.rem; xcb_visualtype_next(&v)) {
                if (v.data->_class == XCB_VISUAL_CLASS_TRUE_COLOR && v.data->red_mask == 0xff0000 && v.data->blue_mask == 0xff) {
                    return v.data->visual_id;
                }
            }
        }
    }
    return XCB_NONE;
}

// An X11 window has an alpha channel from the start or never.
xcb_void_cookie_t xcb_create_window_aux_checked(
    xcb_connection_t *xcb, uint8_t depth, xcb_window_t window, xcb_window_t parent, int16_t x, int16_t y, uint16_t width,
    uint16_t height, uint16_t border, uint16_t class, xcb_visualid_t visual, uint32_t mask, const xcb_create_window_value_list_t *values
) {
    REAL(xcb_create_window_aux_checked);
    if (depth == XCB_COPY_FROM_PARENT && class == XCB_WINDOW_CLASS_INPUT_OUTPUT && !(mask & XCB_CW_OVERRIDE_REDIRECT)) {
        xcb_atom_t property = announced_blur(xcb, parent);
        xcb_visualid_t alpha = property ? alpha_visual(xcb, parent) : XCB_NONE;
        if (alpha != XCB_NONE) {
            xcb_create_window_value_list_t changed = *values;
            changed.background_pixel = 0;
            changed.border_pixel = 0;
            changed.colormap = xcb_generate_id(xcb);
            xcb_create_colormap(xcb, XCB_COLORMAP_ALLOC_NONE, changed.colormap, parent, alpha);
            alpha_window = window;
            alpha_property = property;
            mask |= XCB_CW_BACK_PIXEL | XCB_CW_BORDER_PIXEL | XCB_CW_COLORMAP;
            return real(xcb, 32, window, parent, x, y, width, height, border, class, alpha, mask, &changed);
        }
    }
    return real(xcb, depth, window, parent, x, y, width, height, border, class, visual, mask, values);
}

static Backdrop *backdrop_of(WGPUSurface surface) {
    for (Backdrop *b = backdrops; b; b = b->next) {
        if (b->surface == surface) return b;
    }
    return NULL;
}

WGPUSurface wgpuInstanceCreateSurface(WGPUInstance instance, const WGPUSurfaceDescriptor *desc) {
    REAL(wgpuInstanceCreateSurface);
    WGPUSurface surface = real(instance, desc);
    Backdrop *b = surface ? calloc(1, sizeof *b) : NULL;
    if (!b) return surface;
    b->surface = surface;
    b->see_through = WGPUCompositeAlphaMode_Auto;
    for (const WGPUChainedStruct *chain = desc->nextInChain; chain; chain = chain->next) {
        if (chain->sType == WGPUSType_SurfaceSourceWaylandSurface) {
            b->wayland = ((const WGPUSurfaceSourceWaylandSurface *)chain)->surface;
        } else if (chain->sType == WGPUSType_SurfaceSourceXCBWindow) {
            const WGPUSurfaceSourceXCBWindow *source = (const WGPUSurfaceSourceXCBWindow *)chain;
            b->xcb = source->connection;
            b->window = source->window;
            if (b->window == alpha_window) b->property = alpha_property;
        }
    }
    b->next = backdrops;
    backdrops = b;
    return surface;
}

void wgpuSurfaceRelease(WGPUSurface surface) {
    REAL(wgpuSurfaceRelease);
    for (Backdrop **link = &backdrops; *link; link = &(*link)->next) {
        Backdrop *b = *link;
        if (b->surface != surface) continue;
        *link = b->next;
        free(b);
        break;
    }
    real(surface);
}

WGPUStatus wgpuSurfaceGetCapabilities(WGPUSurface surface, WGPUAdapter adapter, WGPUSurfaceCapabilities *capabilities) {
    REAL(wgpuSurfaceGetCapabilities);
    WGPUStatus status = real(surface, adapter, capabilities);
    Backdrop *b = backdrop_of(surface);
    if (!b || status != WGPUStatus_Success) return status;
    for (size_t i = 0; i < capabilities->alphaModeCount; i++) {
        WGPUCompositeAlphaMode mode = capabilities->alphaModes[i];
        if (mode == WGPUCompositeAlphaMode_Premultiplied) b->see_through = mode;
        // Some drivers only offer this one on X11, where it means the same.
        if (mode == WGPUCompositeAlphaMode_Inherit && b->xcb && b->see_through == WGPUCompositeAlphaMode_Auto) b->see_through = mode;
    }
    return status;
}

static void configure(Backdrop *b) {
    REAL(wgpuSurfaceConfigure);
    WGPUSurfaceConfiguration config = b->config;
    if (config.viewFormatCount > 0) config.viewFormats = &b->view_format;
    if (b->is_see_through) config.alphaMode = b->see_through;
    real(b->surface, &config);
}

void wgpuSurfaceConfigure(WGPUSurface surface, const WGPUSurfaceConfiguration *config) {
    REAL(wgpuSurfaceConfigure);
    Backdrop *b = backdrop_of(surface);
    // `ui` asks for one view format at most.
    if (!b || config->nextInChain || config->viewFormatCount > 1) {
        real(surface, config);
        return;
    }
    b->config = *config;
    if (config->viewFormatCount == 1) b->view_format = config->viewFormats[0];
    configure(b);
}

static Backdrop *backdrop_for(uint64_t host) {
    for (Backdrop *b = backdrops; b; b = b->next) {
        if (b->host == host) return b;
    }
    // The latest window without a host is the one that just opened.
    for (Backdrop *b = backdrops; b; b = b->next) {
        if (b->host != 0) continue;
        b->host = host;
        return b;
    }
    return NULL;
}

static void write_property(Backdrop *b, float scale) {
    if (wanted_count == 0) {
        xcb_delete_property(b->xcb, b->window, b->property);
        return;
    }
    uint32_t edges[MAX_BLUR_RECTS * 4];
    for (uint32_t i = 0; i < wanted_count; i++) {
        float left = floorf(wanted[i].x * scale), top = floorf(wanted[i].y * scale);
        edges[i * 4] = (uint32_t)fmaxf(left, 0.0f);
        edges[i * 4 + 1] = (uint32_t)fmaxf(top, 0.0f);
        edges[i * 4 + 2] = (uint32_t)(ceilf((wanted[i].x + wanted[i].width) * scale) - fmaxf(left, 0.0f));
        edges[i * 4 + 3] = (uint32_t)(ceilf((wanted[i].y + wanted[i].height) * scale) - fmaxf(top, 0.0f));
    }
    xcb_change_property(b->xcb, XCB_PROP_MODE_REPLACE, b->window, b->property, XCB_ATOM_CARDINAL, 32, wanted_count * 4, edges);
}

void bloodyui_add_window_blur(float x, float y, float width, float height) {
    if (wanted_count < MAX_BLUR_RECTS && width > 0.0f && height > 0.0f) wanted[wanted_count++] = (BlurRect){x, y, width, height};
}

uint64_t bloodyui_set_window_blur(uint64_t host, float width, float scale) {
    Backdrop *b = backdrop_for(host);
    bool can_blur = b && b->see_through != WGPUCompositeAlphaMode_Auto && b->config.width > 0
        && (b->wayland ? bloodyui_wayland_can_blur(b->wayland) : b->property != XCB_ATOM_NONE);
    if (!can_blur) wanted_count = 0;
    bool is_same = b && b->shown_count == wanted_count && memcmp(b->shown, wanted, wanted_count * sizeof *wanted) == 0;
    if (b && !is_same) {
        if (wanted_count > 0 && !b->is_see_through) {
            b->is_see_through = true;
            configure(b);
        }
        if (b->wayland) {
            for (uint32_t i = 0; i < wanted_count; i++) {
                b->shown[i] = (BlurRect){wanted[i].x * scale, wanted[i].y * scale, wanted[i].width * scale, wanted[i].height * scale};
            }
            bloodyui_wayland_set_blur(b->wayland, b->shown, wanted_count);
        } else if (b->property) {
            write_property(b, width > 0.0f ? (float)b->config.width / width : 1.0f);
        }
        memcpy(b->shown, wanted, wanted_count * sizeof *wanted);
        b->shown_count = wanted_count;
    }
    bloodyui_shows_desktop = wanted_count > 0;
    wanted_count = 0;
    return can_blur;
}

void *bloodyui_wayland_surface(uint64_t host) {
    Backdrop *b = backdrop_for(host);
    return b ? b->wayland : NULL;
}
#else
void *bloodyui_wayland_surface(uint64_t host) {
    (void)host;
    return NULL;
}

void bloodyui_add_window_blur(float x, float y, float width, float height) {
    (void)x; (void)y; (void)width; (void)height;
}

uint64_t bloodyui_set_window_blur(uint64_t host, float width, float scale) {
    (void)host; (void)width; (void)scale;
    return 0;
}
#endif
