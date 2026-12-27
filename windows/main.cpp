// Rokada for Windows, 64-bit Win32 + the system WebView2 Runtime.
// No localhost server, runtime download, self-extraction or background service.
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#define _WIN32_WINNT 0x0A00
#include <windows.h>
#include <objbase.h>
#include <shellapi.h>
#include <shlobj.h>
#include <wrl.h>
#include <algorithm>
#include <string>
#include <vector>
#include <WebView2.h>
#include "resources.h"
#include "files.h"
#include "window.h"

using Microsoft::WRL::Callback;
using Microsoft::WRL::ComPtr;
using std::wstring;

namespace {
constexpr wchar_t windowClass[] = L"RokadaChess.Desktop.2";
constexpr wchar_t title[] = L"Рокада · Шахматы";
constexpr UINT pickFile = WM_APP + 1, closeGame = WM_APP + 2, startupFailed = WM_APP + 3,
    keyboardLayout = WM_APP + 4;
constexpr UINT_PTR stopTimer = 4;
HWND host = nullptr;
ComPtr<ICoreWebView2Environment> environment;
ComPtr<ICoreWebView2Controller> controller;
ComPtr<ICoreWebView2> web;
wstring fileRequest;
bool closing = false, keepDisplay = false;

void awake() {
    SetThreadExecutionState(ES_CONTINUOUS | (keepDisplay && !closing && !IsIconic(host)
        ? ES_DISPLAY_REQUIRED : 0));
}

HRESULT failed(HRESULT code) {
    if (host) PostMessageW(host, startupFailed, static_cast<WPARAM>(code), 0);
    return S_OK;
}

void bounds() {
    if (!controller || IsIconic(host)) return;
    RECT rect{};
    GetClientRect(host, &rect);
    controller->put_Bounds(rect);
}

HRESULT received(ICoreWebView2*, ICoreWebView2WebMessageReceivedEventArgs *event) {
    LPWSTR raw = nullptr;
    if (FAILED(event->get_Source(&raw))) return S_OK;
    bool valid = appfiles::allowed(raw);
    CoTaskMemFree(raw);
    if (!valid || closing || FAILED(event->TryGetWebMessageAsString(&raw))) return S_OK;
    wstring message(raw);
    CoTaskMemFree(raw);
    if (message.compare(0, 7, L"layout:") == 0) frame::select(host, message.substr(7));
    else if (message.compare(0, 6, L"ready:") == 0) frame::select(host, message.substr(6));
    else if (message == L"wake:1" || message == L"wake:0") {
        keepDisplay = message.back() == L'1';
        awake();
    } else if (message == L"dark:1" || message == L"dark:0")
        frame::titleBar(host, message.back() == L'1');
    else if ((message == L"load" || message.compare(0, 5, L"save:") == 0) && fileRequest.empty()) {
        // Never start a nested modal message loop inside a WebView2 callback.
        if (message.size() > files::limit + 5) web->PostWebMessageAsString(L"error");
        else {
            fileRequest = std::move(message);
            PostMessageW(host, pickFile, 0, 0);
        }
    }
    return S_OK;
}

HRESULT attach(HRESULT hr, ICoreWebView2Controller *created) {
    if (!host) return S_OK;
    if (FAILED(hr) || !created) return failed(hr);
    controller = created;
    hr = controller->get_CoreWebView2(&web);
    if (FAILED(hr)) return failed(hr);
    ComPtr<ICoreWebView2Settings> settings;
    if (SUCCEEDED(web->get_Settings(&settings))) {
        settings->put_IsStatusBarEnabled(FALSE);
        settings->put_IsZoomControlEnabled(FALSE);
        settings->put_AreDefaultContextMenusEnabled(FALSE);
        settings->put_IsWebMessageEnabled(TRUE);
        ComPtr<ICoreWebView2Settings3> shortcuts;
        if (SUCCEEDED(settings.As(&shortcuts))) shortcuts->put_AreBrowserAcceleratorKeysEnabled(FALSE);
    }
    ComPtr<ICoreWebView2Controller2> themed;
    if (SUCCEEDED(controller.As(&themed)))
        themed->put_DefaultBackgroundColor(COREWEBVIEW2_COLOR{255,16,16,40});
    EventRegistrationToken token{};
    // WebView2 can reserve Ctrl+digits for browser tabs. Handle them before
    // browser accelerator processing, then defer the resize to the UI loop.
    hr = controller->add_AcceleratorKeyPressed(Callback<ICoreWebView2AcceleratorKeyPressedEventHandler>(
        [](ICoreWebView2Controller*, ICoreWebView2AcceleratorKeyPressedEventArgs *event) -> HRESULT {
            COREWEBVIEW2_KEY_EVENT_KIND kind{};
            UINT key = 0;
            event->get_KeyEventKind(&kind);
            event->get_VirtualKey(&key);
            if (kind == COREWEBVIEW2_KEY_EVENT_KIND_KEY_DOWN && key >= '1' && key <= '3'
                && (GetKeyState(VK_CONTROL) & 0x8000) && !(GetKeyState(VK_SHIFT) & 0x8000)
                && !(GetKeyState(VK_MENU) & 0x8000)) {
                event->put_Handled(TRUE);
                PostMessageW(host, keyboardLayout, key, 0);
            }
            return S_OK;
        }).Get(), &token);
    if (FAILED(hr)) return failed(hr);
    hr = web->AddWebResourceRequestedFilter(L"*", COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL);
    if (FAILED(hr)) return failed(hr);
    hr = web->add_WebResourceRequested(Callback<ICoreWebView2WebResourceRequestedEventHandler>(
        [](ICoreWebView2*, ICoreWebView2WebResourceRequestedEventArgs *event) -> HRESULT {
            return appfiles::respond(environment.Get(), event);
        }).Get(), &token);
    if (FAILED(hr)) return failed(hr);
    hr = web->add_NavigationStarting(Callback<ICoreWebView2NavigationStartingEventHandler>(
        [](ICoreWebView2*, ICoreWebView2NavigationStartingEventArgs *event) -> HRESULT {
            LPWSTR raw = nullptr;
            if (FAILED(event->get_Uri(&raw))) return event->put_Cancel(TRUE);
            bool ok = appfiles::allowed(raw);
            CoTaskMemFree(raw);
            return event->put_Cancel(!ok);
        }).Get(), &token);
    if (FAILED(hr)) return failed(hr);
    web->add_NewWindowRequested(Callback<ICoreWebView2NewWindowRequestedEventHandler>(
        [](ICoreWebView2*, ICoreWebView2NewWindowRequestedEventArgs *args) -> HRESULT {
            return args->put_Handled(TRUE);
        }).Get(), &token);
    hr = web->add_WebMessageReceived(Callback<ICoreWebView2WebMessageReceivedEventHandler>(
        received).Get(), &token);
    if (FAILED(hr)) return failed(hr);
    bounds();
    controller->put_IsVisible(!IsIconic(host));
    controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
    wstring url = wstring(appfiles::origin) + L"index.html?layout=" + frame::mode;
    hr = web->Navigate(url.c_str());
    return FAILED(hr) ? failed(hr) : S_OK;
}

HRESULT launch(HRESULT hr, ICoreWebView2Environment *created) {
    if (!host) return S_OK;
    if (FAILED(hr) || !created) return failed(hr);
    environment = created;
    hr = created->CreateCoreWebView2Controller(host,
        Callback<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>(attach).Get());
    return FAILED(hr) ? failed(hr) : S_OK;
}

void startGame() {
    PWSTR local = nullptr;
    HRESULT hr = SHGetKnownFolderPath(FOLDERID_LocalAppData, KF_FLAG_CREATE, nullptr, &local);
    if (FAILED(hr)) { failed(hr); return; }
    wstring folder = wstring(local) + L"\\Rokada";
    CoTaskMemFree(local);
    if (!CreateDirectoryW(folder.c_str(), nullptr) && GetLastError() != ERROR_ALREADY_EXISTS) {
        failed(HRESULT_FROM_WIN32(GetLastError()));
        return;
    }
    folder += L"\\WebView2";
    hr = CreateCoreWebView2EnvironmentWithOptions(nullptr, folder.c_str(), nullptr,
        Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(launch).Get());
    if (FAILED(hr)) failed(hr);
}

LRESULT CALLBACK handler(HWND hwnd, UINT msg, WPARAM w, LPARAM l) {
    switch (msg) {
    case WM_GETMINMAXINFO:
        frame::minimum(hwnd, *reinterpret_cast<MINMAXINFO*>(l));
        return 0;
    case WM_DPICHANGED: {
        const RECT &r = *reinterpret_cast<const RECT*>(l);
        SetWindowPos(hwnd, nullptr, r.left, r.top, r.right - r.left, r.bottom - r.top,
            SWP_NOZORDER | SWP_NOACTIVATE);
        bounds();
        return 0;
    }
    case WM_MOVE:
        if (controller) controller->NotifyParentWindowPositionChanged();
        break;
    case WM_SIZE:
        if (controller) {
            if (w == SIZE_MINIMIZED && web) web->PostWebMessageAsString(L"suspend");
            bounds();
            controller->put_IsVisible(w != SIZE_MINIMIZED);
            awake();
        }
        return 0;
    case WM_SETFOCUS:
        if (controller) controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
        return 0;
    case WM_POWERBROADCAST:
        if (w == PBT_APMSUSPEND && web) web->PostWebMessageAsString(L"suspend");
        return TRUE;
    case keyboardLayout:
        if (web && !closing) web->PostWebMessageAsString(w == '1' ? L"mode:auto" :
            w == '2' ? L"mode:wide" : L"mode:tall");
        return 0;
    case pickFile: {
        if (closing || !web || fileRequest.empty()) return 0;
        wstring answer = files::choose(hwnd, fileRequest);
        fileRequest.clear();
        if (web) web->PostWebMessageAsString(answer.c_str());
        return 0;
    }
    case startupFailed: {
        wchar_t message[500]{};
        swprintf_s(message, L"Не удалось запустить Рокаду (0x%08X).\n\n"
            L"Для игры нужен Microsoft Edge WebView2 Runtime. Проверьте его установку и "
            L"доступ к папке профиля.\n\nОткрыть страницу загрузки Microsoft?", static_cast<UINT>(w));
        if (MessageBoxW(hwnd, message, title, MB_ICONWARNING | MB_YESNO | MB_DEFBUTTON2) == IDYES)
            ShellExecuteW(hwnd, L"open", L"https://developer.microsoft.com/microsoft-edge/webview2/",
                nullptr, nullptr, SW_SHOWNORMAL);
        DestroyWindow(hwnd);
        return 0;
    }
    case WM_CLOSE:
        if (closing) return 0;
        closing = true;
        frame::remember(hwnd);
        awake();
        if (web) {
            SetTimer(hwnd, stopTimer, 1800, nullptr);
            HRESULT hr = web->ExecuteScript(L"window.rokadaSuspend?.()",
                Callback<ICoreWebView2ExecuteScriptCompletedHandler>(
                    [hwnd](HRESULT, LPCWSTR) -> HRESULT {
                        PostMessageW(hwnd, closeGame, 0, 0);
                        return S_OK;
                    }).Get());
            if (SUCCEEDED(hr)) return 0;
        }
        DestroyWindow(hwnd);
        return 0;
    case WM_TIMER:
        if (w != stopTimer) break;
        [[fallthrough]];
    case closeGame:
        DestroyWindow(hwnd);
        return 0;
    case WM_DESTROY:
        host = nullptr;
        if (controller) controller->Close();
        web.Reset();
        controller.Reset();
        environment.Reset();
        SetThreadExecutionState(ES_CONTINUOUS);
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(hwnd, msg, w, l);
}
} // namespace

int WINAPI wWinMain(HINSTANCE instance, HINSTANCE, PWSTR, int show) {
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    HANDLE singleton = CreateMutexW(nullptr, FALSE, L"Local\\RokadaChess.Desktop.2");
    if (singleton && GetLastError() == ERROR_ALREADY_EXISTS) {
        if (HWND previous = FindWindowW(windowClass, nullptr)) {
            if (IsIconic(previous)) ShowWindow(previous, SW_RESTORE);
            SetForegroundWindow(previous);
        }
        CloseHandle(singleton);
        return 0;
    }
    if (FAILED(OleInitialize(nullptr))) return 1;
    frame::load();
    WNDCLASSEXW wc{};
    wc.cbSize = sizeof(wc);
    wc.hInstance = instance;
    wc.lpfnWndProc = handler;
    wc.lpszClassName = windowClass;
    wc.hIcon = LoadIconW(instance, MAKEINTRESOURCEW(1));
    wc.hCursor = LoadCursorW(nullptr, IDC_ARROW);
    wc.hbrBackground = CreateSolidBrush(RGB(16, 16, 40));
    if (!RegisterClassExW(&wc)) return 1;
    host = CreateWindowExW(0, windowClass, title, WS_OVERLAPPEDWINDOW | WS_CLIPCHILDREN,
        CW_USEDEFAULT, CW_USEDEFAULT, 0, 0, nullptr, nullptr, instance, nullptr);
    if (!host) return 1;
    frame::fit(host, true);
    frame::titleBar(host, TRUE);
    ShowWindow(host, frame::setting(L"Maximized", 0) ? SW_SHOWMAXIMIZED : show);
    UpdateWindow(host);
    startGame();
    MSG msg{};
    while (GetMessageW(&msg, nullptr, 0, 0) > 0) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
    OleUninitialize();
    if (singleton) CloseHandle(singleton);
    return static_cast<int>(msg.wParam);
}
