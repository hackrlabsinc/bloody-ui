// Starts an interactive window move and shows a grabbing hand on macOS.
#import <AppKit/AppKit.h>
#include <stdint.h>

void *blood_mac_nswindow(uint64_t host);

uint64_t bloodyui_begin_window_move(uint64_t host) {
    NSWindow *window = (__bridge NSWindow *)blood_mac_nswindow(host);
    NSEvent *event = NSApp.currentEvent;
    if (!window || !event) return 0;
    [window performWindowDragWithEvent:event];
    return 1;
}

// `ui` can set its own cursor again at any time, so this is called for every frame and event.
uint64_t bloodyui_set_hand(uint64_t host, uint64_t kind) {
    (void)host;
    if (kind != 0) [(kind == 1 ? NSCursor.openHandCursor : NSCursor.closedHandCursor) set];
    return 1;
}

// `ui` does this itself on macOS, and doesn't blur on Windows.
uint64_t bloodyui_set_blur(uint64_t first, uint64_t count) {
    (void)first; (void)count;
    return 0;
}
