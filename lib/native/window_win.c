// Starts an interactive window move on Windows, as if the click were on the title bar, and shows Mica.
#include <stdint.h>
#include <windows.h>
#include <dwmapi.h>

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

void bloodyui_add_window_blur(float x, float y, float width, float height) {
    (void)x; (void)y; (void)width; (void)height;
}

// `ui` gives its windows a Mica backdrop from Windows 11 22H2 on, which shows wherever nothing covers
// it. This only finds out whether there is one.
uint64_t bloodyui_set_window_blur(uint64_t host, float width, float scale) {
    (void)width; (void)scale;
    const DWORD backdrop_type = 38; // DWMWA_SYSTEMBACKDROP_TYPE
    HWND window = blood_win_hwnd_for_host(host);
    int backdrop = 0;
    // Without this style, `ui` draws on an opaque surface.
    if (!window || !(GetWindowLongPtrW(window, GWL_EXSTYLE) & WS_EX_NOREDIRECTIONBITMAP)) return 0;
    if (FAILED(DwmGetWindowAttribute(window, backdrop_type, &backdrop, sizeof backdrop))) return 0;
    return backdrop > 1; // 0 is up to the system and 1 is none
}
