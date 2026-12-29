// Starts an interactive window move and shows a grabbing hand on Wayland.
//
// `xdg_toplevel.move` needs the window, the seat and the serial of the click, and a cursor needs the
// pointer and the serial of its entry. `ui` shares none of them (anomalyco/blood#1901) and has no
// grabbing hand. `ui` calls `wl_proxy_add_listener` for each object, so this file defines that
// function, notes what it needs, and passes the call on to libwayland. A second pointer on the same
// seat then reports the serials.
#define _GNU_SOURCE
#include <stdbool.h>
#include <stdint.h>

#if defined(__linux__) && defined(__has_include)
#if __has_include(<wayland-client.h>)
#define HAS_WAYLAND 1
#endif
#endif

#ifdef HAS_WAYLAND
#include <dlfcn.h>
#include <stdlib.h>
#include <string.h>
#include <wayland-client.h>

#define LEFT_BUTTON 0x110u
#define XDG_TOPLEVEL_MOVE_OPCODE 5u
#define GET_POINTER_OPCODE 1u
#define SET_SHAPE_OPCODE 1u
#define SHAPE_GRAB 16u
#define SHAPE_GRABBING 17u

// The part of cursor-shape-v1 used here.
static const struct wl_interface shape_device_interface;
static const struct wl_interface *no_types[2];
static const struct wl_interface *get_pointer_types[] = {&shape_device_interface, &wl_pointer_interface};
static const struct wl_message shape_manager_requests[] = {{"destroy", "", no_types}, {"get_pointer", "no", get_pointer_types}};
static const struct wl_message shape_device_requests[] = {{"destroy", "", no_types}, {"set_shape", "uu", no_types}};
static const struct wl_interface shape_manager_interface = {"wp_cursor_shape_manager_v1", 1, 2, shape_manager_requests, 0, NULL};
static const struct wl_interface shape_device_interface = {"wp_cursor_shape_device_v1", 1, 2, shape_device_requests, 0, NULL};

typedef struct Window {
    void *owner; // the listener data that `ui` gives every object of one window
    struct wl_seat *seat;
    struct wl_pointer *pointer;
    struct wl_proxy *toplevel;
    struct wl_proxy *shape_manager;
    struct wl_proxy *shape_device;
    struct Window *next;
} Window;

// `ui` opens a window and polls it on one thread.
static _Thread_local Window *windows;
static _Thread_local Window *pressed;
static _Thread_local uint32_t press_serial;
static _Thread_local Window *entered;
static _Thread_local uint32_t enter_serial;
static _Thread_local uint32_t hand; // the shape to show instead of the one from `ui`, or 0
// From the registry of the window that is opening.
static _Thread_local struct wl_proxy *new_shape_manager;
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

static bool show_hand(void) {
    if (!entered || !entered->shape_manager || !entered->pointer) return false;
    if (!entered->shape_device) {
        struct wl_proxy *manager = entered->shape_manager;
        entered->shape_device = wl_proxy_marshal_flags(
            manager, GET_POINTER_OPCODE, &shape_device_interface, wl_proxy_get_version(manager), 0, NULL, entered->pointer
        );
        if (!entered->shape_device) return false;
    }
    struct wl_proxy *device = entered->shape_device;
    wl_proxy_marshal_flags(device, SET_SHAPE_OPCODE, NULL, wl_proxy_get_version(device), 0, enter_serial, hand);
    return true;
}

static void on_enter(void *data, struct wl_pointer *pointer, uint32_t serial, struct wl_surface *surface, wl_fixed_t x, wl_fixed_t y) {
    (void)pointer; (void)surface; (void)x; (void)y;
    entered = data;
    enter_serial = serial;
    if (hand) show_hand();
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

static void on_global(void *data, struct wl_registry *registry, uint32_t name, const char *interface, uint32_t version) {
    if (!new_shape_manager && strcmp(interface, shape_manager_interface.name) == 0) {
        new_shape_manager = wl_registry_bind(registry, name, &shape_manager_interface, 1);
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

typedef int (*AddListener)(struct wl_proxy *, void (**)(void), void *);

int wl_proxy_add_listener(struct wl_proxy *proxy, void (**listener)(void), void *data) {
    static _Thread_local AddListener add_listener;
    if (!add_listener) add_listener = (AddListener)dlsym(RTLD_NEXT, "wl_proxy_add_listener");
    if (!add_listener) return -1;

    const char *class = wl_proxy_get_class(proxy);
    if (strcmp(class, "wl_registry") == 0 && is_from_ui(listener)) {
        new_shape_manager = NULL;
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
        }
    } else if (strcmp(class, "xdg_toplevel") == 0) {
        Window *window = window_of(data);
        if (window) {
            window->toplevel = proxy;
            window->shape_manager = new_shape_manager;
            new_shape_manager = NULL;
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

uint64_t bloodyui_set_hand(uint64_t host, uint64_t kind) {
    (void)host; // the pointer is in one window at a time
    uint32_t shape = kind == 0 ? 0 : kind == 1 ? SHAPE_GRAB : SHAPE_GRABBING;
    if (shape == hand) return 1;
    hand = shape;
    return hand == 0 || show_hand();
}
#else
uint64_t bloodyui_set_hand(uint64_t host, uint64_t kind) {
    (void)host; (void)kind;
    return 0;
}

uint64_t bloodyui_begin_window_move(uint64_t host) {
    (void)host;
    return 0;
}
#endif
