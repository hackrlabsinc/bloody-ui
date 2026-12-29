// Starts an interactive window move on Windows, as if the click were on the title bar.
#include <stdint.h>
#include <windows.h>

void *blood_win_hwnd_for_host(uint64_t host);

uint64_t bloodyui_begin_window_move(uint64_t host) {
    HWND window = blood_win_hwnd_for_host(host);
    POINT pointer;
    if (!window || !GetCursorPos(&pointer)) return 0;
    ReleaseCapture();
    return PostMessageW(window, WM_NCLBUTTONDOWN, HTCAPTION, MAKELPARAM(pointer.x, pointer.y)) != 0;
}

// Windows has no system cursor for this, so the pointing hand from `ui` stays.
uint64_t bloodyui_set_hand(uint64_t host, uint64_t kind) {
    (void)host; (void)kind;
    return 0;
}

// `ui` does this itself on macOS, and doesn't blur on Windows.
uint64_t bloodyui_set_blur(uint64_t first, uint64_t count) {
    (void)first; (void)count;
    return 0;
}
