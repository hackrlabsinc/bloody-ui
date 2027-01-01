// What the parts that change the window on Linux share.
#pragma once
#include <stdbool.h>
#include <stdint.h>

#define MAX_BLUR_RECTS 16u

typedef struct BlurRect {
    float x, y, width, height;
} BlurRect;

// Whether the desktop shows through the window that is about to be drawn.
extern _Thread_local bool bloodyui_shows_desktop;

// Whether the compositor blurs behind `surface`, a `wl_surface`.
bool bloodyui_wayland_can_blur(void *surface);
// Has it blur behind these parts from the next frame on.
void bloodyui_wayland_set_blur(void *surface, const BlurRect *rects, uint32_t count);

// The `wl_surface` of a window of `ui` that has drawn, or NULL on X11.
void *bloodyui_wayland_surface(uint64_t host);

// `FileDragInfo` in file_drop.blood.
typedef struct FileDrag {
    float x, y;
    uint32_t length, is_dropped;
} FileDrag;
