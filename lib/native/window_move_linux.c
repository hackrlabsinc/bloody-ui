// Starts an interactive window move on Wayland.
//
// `xdg_toplevel.move` needs the window, the seat and the serial of the click, and `ui` shares none
// of them (anomalyco/blood#1901). `ui` calls `wl_proxy_add_listener` for each object, so this file
// defines that function, notes the window and seat, and passes the call on to libwayland. A second
// pointer on the same seat then reports each click's serial.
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

typedef struct Window {
    void *owner; // the listener data that `ui` gives every object of one window
    struct wl_seat *seat;
    struct wl_pointer *pointer;
    struct wl_proxy *toplevel;
    struct Window *next;
} Window;

// `ui` opens a window and polls it on one thread.
static _Thread_local Window *windows;
static _Thread_local Window *pressed;
static _Thread_local uint32_t press_serial;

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

static void on_enter(void *data, struct wl_pointer *pointer, uint32_t serial, struct wl_surface *surface, wl_fixed_t x, wl_fixed_t y) {
    (void)data; (void)pointer; (void)serial; (void)surface; (void)x; (void)y;
}
static void on_leave(void *data, struct wl_pointer *pointer, uint32_t serial, struct wl_surface *surface) {
    (void)pointer; (void)serial; (void)surface;
    if (pressed == data) pressed = NULL;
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

int wl_proxy_add_listener(struct wl_proxy *proxy, void (**listener)(void), void *data) {
    static _Thread_local AddListener add_listener;
    if (!add_listener) add_listener = (AddListener)dlsym(RTLD_NEXT, "wl_proxy_add_listener");
    if (!add_listener) return -1;

    const char *class = wl_proxy_get_class(proxy);
    if (strcmp(class, "wl_seat") == 0) {
        // A new window. An old one at the same address has closed, and its objects with it.
        Window *window = window_of(data);
        if (window) {
            if (pressed == window) pressed = NULL;
            window->seat = (struct wl_seat *)proxy;
            window->pointer = NULL;
            window->toplevel = NULL;
        }
    } else if (strcmp(class, "xdg_toplevel") == 0) {
        Window *window = window_of(data);
        if (window) window->toplevel = proxy;
    } else if (strcmp(class, "wl_pointer") == 0) {
        Window *window = window_of(data);
        if (window && window->seat) {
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
#else
uint64_t bloodyui_begin_window_move(uint64_t host) {
    (void)host;
    return 0;
}
#endif
