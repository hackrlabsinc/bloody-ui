// Starts an interactive window move, shows cursors that `ui` doesn't have and blurs behind a window on Wayland.
//
// `xdg_toplevel.move` needs the window, the seat and the serial of the click, and a cursor needs the
// pointer and the serial of its entry. `ui` shares none of them (anomalyco/blood#1901) and has only
// five cursors. `ui` calls `wl_proxy_add_listener` for each object, so this file defines that
// function, notes what it needs, and passes the call on to libwayland. A second pointer on the same
// seat then reports the serials.
#define _GNU_SOURCE
#include "backdrop_linux.h"
#include <stdbool.h>
#include <stdint.h>

#if defined(__linux__) && defined(__has_include)
#if __has_include(<wayland-client.h>)
#define HAS_WAYLAND 1
#endif
#endif

#ifdef HAS_WAYLAND
#include <dlfcn.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <wayland-client.h>

#define LEFT_BUTTON 0x110u
#define XDG_TOPLEVEL_MOVE_OPCODE 5u
#define GET_POINTER_OPCODE 1u
#define SET_SHAPE_OPCODE 1u
// The place of one is its number from `Cursor.shape` in window.blood.
static const uint32_t shapes[] = {0u, 16u /* grab */, 17u /* grabbing */, 8u /* crosshair */, 13u /* move */, 29u /* nwse_resize */, 28u /* nesw_resize */};
#define HIDDEN 7u

// The part of cursor-shape-v1 used here.
static const struct wl_interface shape_device_interface;
static const struct wl_interface *no_types[2];
static const struct wl_interface *get_pointer_types[] = {&shape_device_interface, &wl_pointer_interface};
static const struct wl_message shape_manager_requests[] = {{"destroy", "", no_types}, {"get_pointer", "no", get_pointer_types}};
static const struct wl_message shape_device_requests[] = {{"destroy", "", no_types}, {"set_shape", "uu", no_types}};
static const struct wl_interface shape_manager_interface = {"wp_cursor_shape_manager_v1", 1, 2, shape_manager_requests, 0, NULL};
static const struct wl_interface shape_device_interface = {"wp_cursor_shape_device_v1", 1, 2, shape_device_requests, 0, NULL};

// The part of ext-background-effect-v1 used here.
#define GET_EFFECT_OPCODE 1u
#define SET_BLUR_REGION_OPCODE 1u
#define CAN_BLUR 1u
static const struct wl_interface effect_interface;
static const struct wl_interface *get_effect_types[] = {&effect_interface, &wl_surface_interface};
static const struct wl_interface *set_region_types[] = {&wl_region_interface};
static const struct wl_message effect_manager_requests[] = {{"destroy", "", no_types}, {"get_background_effect", "no", get_effect_types}};
static const struct wl_message effect_manager_events[] = {{"capabilities", "u", no_types}};
static const struct wl_message effect_requests[] = {{"destroy", "", no_types}, {"set_blur_region", "?o", set_region_types}};
static const struct wl_interface effect_manager_interface = {
    "ext_background_effect_manager_v1", 1, 2, effect_manager_requests, 1, effect_manager_events
};
static const struct wl_interface effect_interface = {"ext_background_effect_surface_v1", 1, 2, effect_requests, 0, NULL};

// What blurring needs from one connection.
typedef struct Effects {
    struct wl_proxy *manager;
    struct wl_compositor *compositor;
    uint32_t capabilities;
} Effects;

typedef struct Window {
    void *owner; // the listener data that `ui` gives every object of one window
    struct wl_seat *seat;
    struct wl_pointer *pointer;
    struct wl_proxy *toplevel;
    struct wl_proxy *shape_manager;
    struct wl_proxy *shape_device;
    struct wl_surface *surface;
    Effects *effects;
    struct wl_proxy *effect;
    struct Window *next;
} Window;

// `ui` opens a window and polls it on one thread.
static _Thread_local Window *windows;
static _Thread_local Window *pressed;
static _Thread_local uint32_t press_serial;
static _Thread_local Window *entered;
static _Thread_local uint32_t enter_serial;
static _Thread_local uint64_t shown_shape; // the shape to show instead of the one from `ui`, or 0
// From the registry of the window that is opening.
static _Thread_local struct wl_proxy *new_shape_manager;
static _Thread_local Effects *new_effects;
static _Thread_local const struct wl_registry_listener *registry_listener;

static Window *window_of(void *owner) {
    for (Window *window = windows; window; window = window->next) {
        if (window->owner == owner) return window;
    }
    Window *window = calloc(1, sizeof *window);
    if (!window) return NULL;
    window->owner = owner;
    window->next = windows;
    windows = window;
    return window;
}

static bool show_shape(void) {
    if (!entered || !entered->pointer) return false;
    if (shown_shape == HIDDEN) {
        wl_pointer_set_cursor(entered->pointer, enter_serial, NULL, 0, 0);
        return true;
    }
    if (!entered->shape_manager) return false;
    if (!entered->shape_device) {
        struct wl_proxy *manager = entered->shape_manager;
        entered->shape_device = wl_proxy_marshal_flags(
            manager, GET_POINTER_OPCODE, &shape_device_interface, wl_proxy_get_version(manager), 0, NULL, entered->pointer
        );
        if (!entered->shape_device) return false;
    }
    struct wl_proxy *device = entered->shape_device;
    wl_proxy_marshal_flags(device, SET_SHAPE_OPCODE, NULL, wl_proxy_get_version(device), 0, enter_serial, shapes[shown_shape]);
    return true;
}

static void on_enter(void *data, struct wl_pointer *pointer, uint32_t serial, struct wl_surface *surface, wl_fixed_t x, wl_fixed_t y) {
    (void)pointer; (void)surface; (void)x; (void)y;
    entered = data;
    enter_serial = serial;
    if (shown_shape) show_shape();
}
static void on_leave(void *data, struct wl_pointer *pointer, uint32_t serial, struct wl_surface *surface) {
    (void)pointer; (void)serial; (void)surface;
    if (pressed == data) pressed = NULL;
    if (entered == data) entered = NULL;
}
static void on_motion(void *data, struct wl_pointer *pointer, uint32_t time, wl_fixed_t x, wl_fixed_t y) {
    (void)data; (void)pointer; (void)time; (void)x; (void)y;
}
static void on_button(void *data, struct wl_pointer *pointer, uint32_t serial, uint32_t time, uint32_t button, uint32_t state) {
    (void)pointer; (void)time;
    if (button != LEFT_BUTTON) return;
    pressed = state == WL_POINTER_BUTTON_STATE_PRESSED ? data : NULL;
    press_serial = serial;
}
static void on_axis(void *data, struct wl_pointer *pointer, uint32_t time, uint32_t axis, wl_fixed_t value) {
    (void)data; (void)pointer; (void)time; (void)axis; (void)value;
}
static void on_frame(void *data, struct wl_pointer *pointer) { (void)data; (void)pointer; }
static void on_axis_source(void *data, struct wl_pointer *pointer, uint32_t source) { (void)data; (void)pointer; (void)source; }
static void on_axis_stop(void *data, struct wl_pointer *pointer, uint32_t time, uint32_t axis) {
    (void)data; (void)pointer; (void)time; (void)axis;
}
static void on_axis_discrete(void *data, struct wl_pointer *pointer, uint32_t axis, int32_t steps) {
    (void)data; (void)pointer; (void)axis; (void)steps;
}
// The same events that `ui` handles, since both pointers have the seat's version.
static const struct wl_pointer_listener pointer_listener = {
    .enter = on_enter, .leave = on_leave, .motion = on_motion, .button = on_button, .axis = on_axis,
    .frame = on_frame, .axis_source = on_axis_source, .axis_stop = on_axis_stop, .axis_discrete = on_axis_discrete,
};

typedef int (*AddListener)(struct wl_proxy *, void (**)(void), void *);

static AddListener real_add_listener(void) {
    static _Thread_local AddListener add_listener;
    if (!add_listener) add_listener = (AddListener)dlsym(RTLD_NEXT, "wl_proxy_add_listener");
    return add_listener;
}

static void on_capabilities(void *data, struct wl_proxy *manager, uint32_t flags) {
    (void)manager;
    ((Effects *)data)->capabilities = flags;
}
static const struct {
    void (*capabilities)(void *, struct wl_proxy *, uint32_t);
} effect_manager_listener = {on_capabilities};

static void on_global(void *data, struct wl_registry *registry, uint32_t name, const char *interface, uint32_t version) {
    if (!new_shape_manager && strcmp(interface, shape_manager_interface.name) == 0) {
        new_shape_manager = wl_registry_bind(registry, name, &shape_manager_interface, 1);
    }
    if (new_effects && !new_effects->manager && strcmp(interface, effect_manager_interface.name) == 0) {
        new_effects->manager = wl_registry_bind(registry, name, &effect_manager_interface, 1);
        if (new_effects->manager) real_add_listener()(new_effects->manager, (void (**)(void))&effect_manager_listener, new_effects);
    }
    if (new_effects && !new_effects->compositor && strcmp(interface, wl_compositor_interface.name) == 0) {
        new_effects->compositor = wl_registry_bind(registry, name, &wl_compositor_interface, 1);
    }
    registry_listener->global(data, registry, name, interface, version);
}
static void on_global_remove(void *data, struct wl_registry *registry, uint32_t name) {
    registry_listener->global_remove(data, registry, name);
}
static const struct wl_registry_listener wrapped_registry_listener = {.global = on_global, .global_remove = on_global_remove};

// Graphics drivers open registries of their own, with listeners from their own libraries.
static bool is_from_ui(const void *listener) {
    Dl_info theirs, ours;
    return dladdr(listener, &theirs) && dladdr(&wrapped_registry_listener, &ours) && theirs.dli_fbase == ours.dli_fbase;
}

int wl_proxy_add_listener(struct wl_proxy *proxy, void (**listener)(void), void *data) {
    AddListener add_listener = real_add_listener();
    if (!add_listener) return -1;

    const char *class = wl_proxy_get_class(proxy);
    if (strcmp(class, "wl_registry") == 0 && is_from_ui(listener)) {
        new_shape_manager = NULL;
        new_effects = calloc(1, sizeof *new_effects);
        registry_listener = (const struct wl_registry_listener *)listener;
        return add_listener(proxy, (void (**)(void))&wrapped_registry_listener, data);
    }
    if (strcmp(class, "wl_seat") == 0) {
        // A new window. An old one at the same address has closed, and its objects with it.
        Window *window = window_of(data);
        if (window) {
            if (pressed == window) pressed = NULL;
            if (entered == window) entered = NULL;
            window->seat = (struct wl_seat *)proxy;
            window->pointer = NULL;
            window->toplevel = NULL;
            window->shape_manager = NULL;
            window->shape_device = NULL;
            window->surface = NULL;
            window->effects = NULL;
            window->effect = NULL;
        }
    } else if (strcmp(class, "wl_surface") == 0 && is_from_ui(listener)) {
        Window *window = window_of(data);
        if (window) window->surface = (struct wl_surface *)proxy;
    } else if (strcmp(class, "xdg_toplevel") == 0) {
        Window *window = window_of(data);
        if (window) {
            window->toplevel = proxy;
            window->shape_manager = new_shape_manager;
            new_shape_manager = NULL;
            window->effects = new_effects;
            new_effects = NULL;
        }
    } else if (strcmp(class, "wl_pointer") == 0) {
        Window *window = window_of(data);
        if (window && window->seat) {
            if (window->shape_device) wl_proxy_marshal_flags(window->shape_device, 0, NULL, 1, WL_MARSHAL_FLAG_DESTROY);
            window->shape_device = NULL;
            if (window->pointer) wl_pointer_destroy(window->pointer);
            window->pointer = wl_seat_get_pointer(window->seat);
            if (window->pointer) add_listener((struct wl_proxy *)window->pointer, (void (**)(void))&pointer_listener, window);
        }
    }
    return add_listener(proxy, listener, data);
}

static Window *window_with(void *surface) {
    for (Window *window = windows; window; window = window->next) {
        if (window->surface == surface) return window;
    }
    return NULL;
}

bool bloodyui_wayland_can_blur(void *surface) {
    Window *window = window_with(surface);
    Effects *effects = window ? window->effects : NULL;
    return effects && effects->manager && effects->compositor && (effects->capabilities & CAN_BLUR);
}

void bloodyui_wayland_set_blur(void *surface, const BlurRect *rects, uint32_t count) {
    Window *window = window_with(surface);
    Effects *effects = window ? window->effects : NULL;
    if (!effects || !effects->manager || !effects->compositor) return;
    if (!window->effect) {
        window->effect = wl_proxy_marshal_flags(
            effects->manager, GET_EFFECT_OPCODE, &effect_interface, wl_proxy_get_version(effects->manager), 0, NULL, window->surface
        );
        if (!window->effect) return;
    }
    struct wl_region *blurred = wl_compositor_create_region(effects->compositor);
    struct wl_region *opaque = wl_compositor_create_region(effects->compositor);
    // The rest of the window covers what is behind it, so the compositor can skip that.
    wl_region_add(opaque, 0, 0, INT32_MAX, INT32_MAX);
    for (uint32_t i = 0; i < count; i++) {
        int32_t x = (int32_t)floorf(rects[i].x), y = (int32_t)floorf(rects[i].y);
        int32_t width = (int32_t)ceilf(rects[i].x + rects[i].width) - x, height = (int32_t)ceilf(rects[i].y + rects[i].height) - y;
        wl_region_add(blurred, x, y, width, height);
        wl_region_subtract(opaque, x, y, width, height);
    }
    wl_proxy_marshal_flags(
        window->effect, SET_BLUR_REGION_OPCODE, NULL, wl_proxy_get_version(window->effect), 0, count > 0 ? blurred : NULL
    );
    wl_surface_set_opaque_region(window->surface, opaque);
    wl_region_destroy(blurred);
    wl_region_destroy(opaque);
}

uint64_t bloodyui_begin_window_move(uint64_t host) {
    (void)host; // the pressed window is the one to move
    Window *window = pressed;
    pressed = NULL;
    if (!window || !window->toplevel) return 0;
    wl_proxy_marshal_flags(
        window->toplevel, XDG_TOPLEVEL_MOVE_OPCODE, NULL, wl_proxy_get_version(window->toplevel), 0, window->seat, press_serial
    );
    return 1;
}

uint64_t bloodyui_set_cursor_shape(uint64_t host, uint64_t kind) {
    (void)host; // the pointer is in one window at a time
    if (kind > HIDDEN || kind == shown_shape) return kind <= HIDDEN;
    shown_shape = kind;
    return kind == 0 || show_shape();
}
#else
bool bloodyui_wayland_can_blur(void *surface) {
    (void)surface;
    return false;
}

void bloodyui_wayland_set_blur(void *surface, const BlurRect *rects, uint32_t count) {
    (void)surface; (void)rects; (void)count;
}

uint64_t bloodyui_set_cursor_shape(uint64_t host, uint64_t kind) {
    (void)host; (void)kind;
    return 0;
}

uint64_t bloodyui_begin_window_move(uint64_t host) {
    (void)host;
    return 0;
}
#endif
