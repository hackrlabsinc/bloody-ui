// Starts an interactive window move on macOS.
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
