#pragma once
#include <compressapi.h>
#include <shlwapi.h>
#include <string_view>

namespace appfiles {
struct Asset { const wchar_t *path, *mime; int id; DWORD length; bool compressed; };
#include "assets.h"

constexpr wchar_t origin[] = L"https://rokada.invalid/";
inline bool local(std::wstring_view url) { return url.substr(0, ARRAYSIZE(origin) - 1) == origin; }
inline bool allowed(std::wstring_view url) {
    return local(url) && url.substr(0, url.find_first_of(L"?#")) == L"https://rokada.invalid/index.html";
}
inline IStream* open(const Asset &asset) {
    auto info = FindResourceW(nullptr, MAKEINTRESOURCEW(asset.id), RT_RCDATA);
    if (!info) return nullptr;
    auto loaded = LoadResource(nullptr, info);
    auto src = loaded ? LockResource(loaded) : nullptr;
    DWORD size = SizeofResource(nullptr, info);
    if (!src || !size) return nullptr;
    if (!asset.compressed) return SHCreateMemStream(static_cast<const BYTE*>(src), size);
    std::vector<BYTE> bytes(asset.length);
    DECOMPRESSOR_HANDLE handle = nullptr;
    if (!CreateDecompressor(COMPRESS_ALGORITHM_MSZIP, nullptr, &handle)) return nullptr;
    SIZE_T length = 0;
    BOOL ok = Decompress(handle, src, size, bytes.data(), bytes.size(), &length);
    CloseDecompressor(handle);
    if (!ok || length != asset.length) return nullptr;
    return SHCreateMemStream(bytes.data(), asset.length);
}

inline HRESULT respond(ICoreWebView2Environment *env, ICoreWebView2WebResourceRequestedEventArgs *event) {
    using Microsoft::WRL::ComPtr;
    ComPtr<ICoreWebView2WebResourceRequest> request;
    LPWSTR raw = nullptr;
    if (FAILED(event->get_Request(&request)) || FAILED(request->get_Uri(&raw))) return E_FAIL;
    std::wstring url(raw);
    CoTaskMemFree(raw);
    if (url.compare(0, 5, L"blob:") == 0 || url.compare(0, 5, L"data:") == 0) return S_OK;
    std::wstring headers = L"Cache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n";
    ComPtr<IStream> stream;
    if (local(url)) {
        auto path = url.substr(ARRAYSIZE(origin) - 2);
        path.resize(std::min(path.size(), path.find_first_of(L"?#")));
        for (const Asset &asset : assets) {
            if (path != asset.path) continue;
            stream.Attach(open(asset));
            headers += L"Content-Type: ";
            headers += asset.mime;
            if (path == L"/index.html")
                headers += L"\r\nContent-Security-Policy: default-src 'self'; connect-src 'self' blob:; "
                           L"script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; "
                           L"img-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; "
                           L"base-uri 'none'; form-action 'none'; frame-src 'none'";
            break;
        }
    }
    ComPtr<ICoreWebView2WebResourceResponse> response;
    const bool found = stream.Get() != nullptr;
    HRESULT hr = env->CreateWebResourceResponse(stream.Get(), found ? 200 : 404,
        found ? L"OK" : L"Not Found", headers.c_str(), &response);
    return FAILED(hr) ? hr : event->put_Response(response.Get());
}
} // namespace appfiles
