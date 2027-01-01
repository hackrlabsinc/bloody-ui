// Starts an interactive window move, shows cursors that `ui` doesn't have, blurs behind a window and takes
// files from other apps on Wayland.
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
#include <errno.h>
#include <fcntl.h>
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>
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

// Files from other apps. `ui` has a data device for its clipboard and turns every drag down, so this
// stands between the two: `ui` still owns the offers, and destroys them.
static const char file_list[] = "text/uri-list";
#define MOST_FILE_BYTES (4u << 20)
#define MOST_FILE_SECONDS 5

typedef struct Drag {
    struct wl_surface *surface; // the window under the files, or NULL
    float x, y;
    bool is_dropped;
    int pipe; // the list while it arrives, or -1
    time_t started;
    uint8_t *list;
    size_t length, room;
} Drag;

static _Thread_local Drag drag = {.pipe = -1};
static _Thread_local struct wl_data_offer *new_files; // the last offer, if it has files
static _Thread_local struct wl_data_offer *dragged;
static _Thread_local const struct wl_data_device_listener *device_listener;
static _Thread_local const struct wl_data_offer_listener *offer_listener;

// The offer has to stay until the list has arrived, or the other app stops sending it.
static _Thread_local struct wl_data_device *drop_device;
static _Thread_local void *drop_data;

static void end_drag(void) {
    if (drop_device) {
#ifdef WL_DATA_OFFER_FINISH_SINCE_VERSION
        if (dragged && wl_proxy_get_version((struct wl_proxy *)dragged) >= WL_DATA_OFFER_FINISH_SINCE_VERSION) wl_data_offer_finish(dragged);
#endif
        device_listener->leave(drop_data, drop_device); // `ui` destroys the offer
        drop_device = NULL;
    }
    dragged = NULL;
    if (drag.pipe >= 0) close(drag.pipe);
    free(drag.list);
    drag = (Drag){.pipe = -1};
}

static time_t now_seconds(void) {
    struct timespec now = {0};
    clock_gettime(CLOCK_MONOTONIC, &now);
    return now.tv_sec;
}

static void on_offer_type(void *data, struct wl_data_offer *offer, const char *type) {
    if (strcmp(type, file_list) == 0) new_files = offer;
    offer_listener->offer(data, offer, type);
}
static void on_offer_actions(void *data, struct wl_data_offer *offer, uint32_t actions) {
    if (offer_listener->source_actions) offer_listener->source_actions(data, offer, actions);
}
static void on_offer_action(void *data, struct wl_data_offer *offer, uint32_t action) {
    if (offer_listener->action) offer_listener->action(data, offer, action);
}
static const struct wl_data_offer_listener wrapped_offer_listener = {
    .offer = on_offer_type, .source_actions = on_offer_actions, .action = on_offer_action,
};

static void on_data_offer(void *data, struct wl_data_device *device, struct wl_data_offer *offer) {
    new_files = NULL;
    device_listener->data_offer(data, device, offer);
}
static void on_drag_enter(
    void *data, struct wl_data_device *device, uint32_t serial, struct wl_surface *surface, wl_fixed_t x, wl_fixed_t y, struct wl_data_offer *offer
) {
    if (drop_device != device) drop_device = NULL; // that window has closed
    end_drag();
    device_listener->enter(data, device, serial, surface, x, y, offer);
    dragged = offer && offer == new_files ? offer : NULL;
    new_files = NULL;
    if (!dragged) return;
    wl_data_offer_accept(dragged, serial, file_list);
#ifdef WL_DATA_OFFER_SET_ACTIONS_SINCE_VERSION
    if (wl_proxy_get_version((struct wl_proxy *)dragged) >= WL_DATA_OFFER_SET_ACTIONS_SINCE_VERSION) {
        wl_data_offer_set_actions(dragged, WL_DATA_DEVICE_MANAGER_DND_ACTION_COPY, WL_DATA_DEVICE_MANAGER_DND_ACTION_COPY);
    }
#endif
    drag.surface = surface;
    drag.x = (float)wl_fixed_to_double(x);
    drag.y = (float)wl_fixed_to_double(y);
}
static void on_drag_leave(void *data, struct wl_data_device *device) {
    // Compositors also send this after a drop, whose list is still on its way.
    if (drop_device == device) return;
    end_drag();
    device_listener->leave(data, device);
}
static void on_drag_motion(void *data, struct wl_data_device *device, uint32_t time, wl_fixed_t x, wl_fixed_t y) {
    if (drag.surface && !drag.is_dropped) {
        drag.x = (float)wl_fixed_to_double(x);
        drag.y = (float)wl_fixed_to_double(y);
    }
    device_listener->motion(data, device, time, x, y);
}
static void on_drop(void *data, struct wl_data_device *device) {
    int ends[2];
    if (dragged && drag.surface && pipe2(ends, O_CLOEXEC | O_NONBLOCK) == 0) {
        // Only this end may not wait. The other app may expect a pipe that does.
        fcntl(ends[1], F_SETFL, fcntl(ends[1], F_GETFL) & ~O_NONBLOCK);
        // `ui` sends this after it has handled the events.
        wl_data_offer_receive(dragged, file_list, ends[1]);
        close(ends[1]);
        drag.pipe = ends[0];
        drag.is_dropped = true;
        drag.started = now_seconds();
        drop_device = device;
        drop_data = data;
    } else {
        end_drag();
    }
    device_listener->drop(data, device);
}
static void on_selection(void *data, struct wl_data_device *device, struct wl_data_offer *offer) {
    device_listener->selection(data, device, offer);
}
static const struct wl_data_device_listener wrapped_device_listener = {
    .data_offer = on_data_offer, .enter = on_drag_enter, .leave = on_drag_leave, .motion = on_drag_motion, .drop = on_drop, .selection = on_selection,
};

// Reads what has arrived. Returns whether that is all of it.
static bool has_list(void) {
    while (drag.pipe >= 0) {
        if (drag.length == drag.room) {
            size_t room = drag.room ? drag.room * 2 : 4096;
            uint8_t *list = room <= MOST_FILE_BYTES ? realloc(drag.list, room) : NULL;
            if (!list) { end_drag(); return false; }
            drag.list = list;
            drag.room = room;
        }
        ssize_t count = read(drag.pipe, drag.list + drag.length, drag.room - drag.length);
        if (count > 0) {
            drag.length += (size_t)count;
        } else if (count == 0) {
            close(drag.pipe);
            drag.pipe = -1;
        } else if (errno == EAGAIN && now_seconds() - drag.started <= MOST_FILE_SECONDS) {
            return false;
        } else if (errno != EINTR) {
            end_drag();
            return false;
        }
    }
    return true;
}

uint64_t bloodyui_file_drag(uint64_t host, FileDrag *out) {
    if (!drag.surface || drag.surface != bloodyui_wayland_surface(host)) return 0;
    if (drag.is_dropped && !has_list()) return 0;
    *out = (FileDrag){drag.x, drag.y, (uint32_t)drag.length, drag.is_dropped};
    return 1;
}

void bloodyui_take_files(uint8_t *out, uint64_t length) {
    if (drag.is_dropped && length > 0 && drag.list) memcpy(out, drag.list, length < drag.length ? length : drag.length);
    end_drag();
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
    if (strcmp(class, "wl_data_device") == 0 && is_from_ui(listener)) {
        device_listener = (const struct wl_data_device_listener *)listener;
        return add_listener(proxy, (void (**)(void))&wrapped_device_listener, data);
    }
    if (strcmp(class, "wl_data_offer") == 0 && is_from_ui(listener)) {
        offer_listener = (const struct wl_data_offer_listener *)listener;
        return add_listener(proxy, (void (**)(void))&wrapped_offer_listener, data);
    }
    if (strcmp(class, "wl_seat") == 0) {
        // A new window. An old one at the same address has closed, and its objects with it.
        Window *window = window_of(data);
        if (window) {
            if (pressed == window) pressed = NULL;
            if (entered == window) entered = NULL;
            drop_device = NULL;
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

uint64_t bloodyui_file_drag(uint64_t host, FileDrag *out) {
    (void)host; (void)out;
    return 0;
}

void bloodyui_take_files(uint8_t *out, uint64_t length) {
    (void)out; (void)length;
}
#endif
