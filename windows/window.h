#pragma once
#include <dwmapi.h>

// Work in logical (96 dpi) client pixels. Recalculate the non-client area for
// the actual monitor, including high DPI displays and taskbars on any edge.
namespace frame {
using std::wstring;
constexpr wchar_t key[] = L"Software\\RokadaChess\\Desktop";
inline wstring mode = L"auto";
inline bool valid(const wstring &value) { return value == L"auto" || value == L"wide" || value == L"tall"; }
inline DWORD setting(const wchar_t *name, DWORD fallback) {
    DWORD value = 0, bytes = sizeof(value);
    return RegGetValueW(HKEY_CURRENT_USER, key, name, RRF_RT_REG_DWORD, nullptr, &value, &bytes) ==
        ERROR_SUCCESS ? value : fallback;
}
inline void save(const wchar_t *name, DWORD value) {
    RegSetKeyValueW(HKEY_CURRENT_USER, key, name, REG_DWORD, &value, sizeof(value));
}
inline void load() {
    DWORD choice = setting(L"Layout", 0);
    mode = choice == 1 ? L"wide" : choice == 2 ? L"tall" : L"auto";
}
inline RECT workarea(HWND hwnd) {
    MONITORINFO info{};
    info.cbSize = sizeof(info);
    GetMonitorInfoW(MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST), &info);
    return info.rcWork;
}
inline SIZE outer(HWND hwnd, int w, int h) {
    UINT dpi = GetDpiForWindow(hwnd);
    if (!dpi) dpi = 96;
    RECT rect{0, 0, MulDiv(w, dpi, 96), MulDiv(h, dpi, 96)};
    AdjustWindowRectExForDpi(&rect, WS_OVERLAPPEDWINDOW, FALSE, 0, dpi);
    RECT work = workarea(hwnd);
    return {std::min(rect.right - rect.left, work.right - work.left),
            std::min(rect.bottom - rect.top, work.bottom - work.top)};
}
inline void minimum(HWND hwnd, MINMAXINFO &limits) {
    SIZE size = mode == L"wide" ? outer(hwnd, 756, 520) : outer(hwnd, 370, 569);
    limits.ptMinTrackSize = {size.cx, size.cy};
}
inline void fit(HWND hwnd, bool initial = false) {
    if (!initial && mode == L"auto") return; // Auto never forces a window shape.
    if (!initial && IsZoomed(hwnd)) ShowWindow(hwnd, SW_RESTORE);
    RECT work = workarea(hwnd);
    int w = mode == L"tall" ? 462 : 1072, h = mode == L"tall" ? 842 : 736;
    if (mode == L"tall") {
        int workHeight = MulDiv(work.bottom - work.top, 96, GetDpiForWindow(hwnd));
        w = std::clamp(workHeight - 322, 378, 462);
    }
    if (initial) {
        w = std::clamp<int>(setting(L"Width", w), mode == L"wide" ? 756 : 370, 8192);
        h = std::clamp<int>(setting(L"Height", h), mode == L"wide" ? 520 : 569, 8192);
    }
    SIZE size = outer(hwnd, w, h);
    RECT rect = work;
    if (!initial) GetWindowRect(hwnd, &rect);
    LONG x = std::clamp((rect.left + rect.right - size.cx) / 2, work.left, work.right - size.cx);
    LONG y = std::clamp((rect.top + rect.bottom - size.cy) / 2, work.top, work.bottom - size.cy);
    SetWindowPos(hwnd, nullptr, x, y, size.cx, size.cy, SWP_NOZORDER | SWP_NOACTIVATE);
}
inline void remember(HWND hwnd) {
    if (IsIconic(hwnd)) return;
    save(L"Maximized", IsZoomed(hwnd) ? 1 : 0);
    if (IsZoomed(hwnd)) return;
    RECT client{};
    GetClientRect(hwnd, &client);
    const UINT dpi = GetDpiForWindow(hwnd);
    if (dpi && client.right && client.bottom) {
        save(L"Width", MulDiv(client.right, 96, dpi));
        save(L"Height", MulDiv(client.bottom, 96, dpi));
    }
}
inline void select(HWND hwnd, const wstring &choice) {
    if (!valid(choice) || mode == choice) return;
    mode = choice;
    save(L"Layout", mode == L"tall" ? 2 : mode == L"wide" ? 1 : 0);
    fit(hwnd);
    remember(hwnd);
}
inline void titleBar(HWND hwnd, BOOL dark) {
    if (FAILED(DwmSetWindowAttribute(hwnd, 20, &dark, sizeof(dark))))
        DwmSetWindowAttribute(hwnd, 19, &dark, sizeof(dark));
}
} // namespace frame
