// Starts an interactive window move, shows cursors that `ui` doesn't have and blurs behind a window on macOS.
#import <AppKit/AppKit.h>
#import <QuartzCore/QuartzCore.h>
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
uint64_t bloodyui_set_cursor_shape(uint64_t host, uint64_t kind) {
    (void)host;
    static NSCursor *hidden;
    NSCursor *cursor = nil;
    if (kind == 1 || kind == 4) cursor = NSCursor.openHandCursor;
    if (kind == 2) cursor = NSCursor.closedHandCursor;
    if (kind == 3) cursor = NSCursor.crosshairCursor;
#if __MAC_OS_X_VERSION_MAX_ALLOWED >= 150000
    if (@available(macOS 15.0, *)) {
        NSCursorFrameResizePosition corner = kind == 5 ? NSCursorFrameResizePositionTopLeft : NSCursorFrameResizePositionTopRight;
        if (kind == 5 || kind == 6) cursor = [NSCursor frameResizeCursorFromPosition:corner inDirections:NSCursorFrameResizeDirectionsAll];
    }
#endif
    if (kind == 7) {
        if (!hidden) hidden = [[NSCursor alloc] initWithImage:[[NSImage alloc] initWithSize:NSMakeSize(16, 16)] hotSpot:NSZeroPoint];
        cursor = hidden;
    }
    [cursor set];
    return cursor != nil;
}

// `ui` does this itself on macOS, and doesn't blur on Windows.
uint64_t bloodyui_set_blur(uint64_t first, uint64_t count) {
    (void)first; (void)count;
    return 0;
}

#define MAX_BLUR_RECTS 16u

static NSRect wanted[MAX_BLUR_RECTS];
static uint32_t wanted_count;

void bloodyui_add_window_blur(float x, float y, float width, float height) {
    if (wanted_count < MAX_BLUR_RECTS && width > 0.0f && height > 0.0f) wanted[wanted_count++] = NSMakeRect(x, y, width, height);
}

// Puts a view that blurs the desktop behind each part that wants it. `ui` draws on a clear layer above
// them, and on macOS it has an opaque view below that these cover.
uint64_t bloodyui_set_window_blur(uint64_t host, float width, float scale) {
    (void)width;
    uint32_t count = wanted_count;
    wanted_count = 0;
    NSWindow *window = (__bridge NSWindow *)blood_mac_nswindow(host);
    NSView *root = window.contentView;
    NSView *drawing = nil;
    NSMutableArray<NSVisualEffectView *> *views = [NSMutableArray array];
    for (NSView *view in root.subviews) {
        if ([view.identifier isEqualToString:@"bloodyui-blur"]) [views addObject:(NSVisualEffectView *)view];
        if (!drawing && [view.layer isKindOfClass:NSClassFromString(@"CAMetalLayer")]) drawing = view;
    }
    if (!drawing) return 0;
    [CATransaction begin];
    [CATransaction setDisableActions:YES];
    for (uint32_t i = 0; i < count; i++) {
        NSVisualEffectView *view = i < views.count ? views[i] : nil;
        if (!view) {
            view = [[NSVisualEffectView alloc] initWithFrame:NSZeroRect];
            view.identifier = @"bloodyui-blur";
            view.material = NSVisualEffectMaterialSidebar;
            view.blendingMode = NSVisualEffectBlendingModeBehindWindow;
            view.state = NSVisualEffectStateFollowsWindowActiveState;
            [root addSubview:view positioned:NSWindowBelow relativeTo:drawing];
        }
        CGFloat top = wanted[i].origin.y * scale, height = wanted[i].size.height * scale;
        NSRect frame = NSMakeRect(
            wanted[i].origin.x * scale, root.isFlipped ? top : root.bounds.size.height - top - height, wanted[i].size.width * scale, height
        );
        if (!NSEqualRects(view.frame, frame)) view.frame = frame;
        view.hidden = NO;
    }
    for (NSUInteger i = count; i < views.count; i++) views[i].hidden = YES;
    [CATransaction commit];
    return 1;
}

// Files from other apps only arrive on Wayland so far.
uint64_t bloodyui_file_drag(uint64_t host, void *out) {
    (void)host; (void)out;
    return 0;
}

void bloodyui_take_files(uint8_t *out, uint64_t length) {
    (void)out; (void)length;
}
