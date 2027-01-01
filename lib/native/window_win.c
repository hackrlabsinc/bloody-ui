// Starts an interactive window move on Windows, as if the click were on the title bar, shows cursors
// that `ui` doesn't have, and shows Mica.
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

// `ui` sets its own cursor again when the pointer moves, so this is called for every frame. Windows has
// no system cursor for the hands of 1 and 2, so the pointing hand from `ui` stays.
uint64_t bloodyui_set_cursor_shape(uint64_t host, uint64_t kind) {
    HWND window = blood_win_hwnd_for_host(host);
    POINT pointer;
    if (kind < 3 || kind > 7) return 0;
    // The pointer can be over another window, which has a cursor of its own.
    if (!window || !GetCursorPos(&pointer) || (WindowFromPoint(pointer) != window && GetCapture() != window)) return 0;
    LPCWSTR name = kind == 3 ? IDC_CROSS : kind == 4 ? IDC_SIZEALL : kind == 5 ? IDC_SIZENWSE : IDC_SIZENESW;
    SetCursor(kind == 7 ? NULL : LoadCursorW(NULL, name));
    return 1;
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

// Files from other apps only arrive on Wayland so far.
uint64_t bloodyui_file_drag(uint64_t host, void *out) {
    (void)host; (void)out;
    return 0;
}

void bloodyui_take_files(uint8_t *out, uint64_t length) {
    (void)out; (void)length;
}
