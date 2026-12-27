#pragma once
#include <commdlg.h>

// Only a native file picker chooses the path. The game receives the contents
// after selection and validates the whole profile before offering a restore.
namespace files {
using std::wstring;
constexpr DWORD limit = 6 * 1024 * 1024;
inline bool write(const wstring &path, const wstring &json) {
    if (json.empty() || json.size() > limit || json.front() != L'{' || json.back() != L'}')
        return false;
    int count = WideCharToMultiByte(CP_UTF8, WC_ERR_INVALID_CHARS, json.data(),
        static_cast<int>(json.size()), nullptr, 0, nullptr, nullptr);
    if (!count || count > static_cast<int>(limit)) return false;
    std::string bytes(count, '\0');
    if (!WideCharToMultiByte(CP_UTF8, WC_ERR_INVALID_CHARS, json.data(),
        static_cast<int>(json.size()), bytes.data(), count, nullptr, nullptr)) return false;
    GUID id{};
    wchar_t suffix[40]{};
    if (FAILED(CoCreateGuid(&id)) || !StringFromGUID2(id, suffix, ARRAYSIZE(suffix))) return false;
    wstring temp = path + L"." + suffix + L".tmp";
    HANDLE file = CreateFileW(temp.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_NEW,
        FILE_ATTRIBUTE_NORMAL, nullptr);
    if (file == INVALID_HANDLE_VALUE) return false;
    DWORD written = 0;
    bool ok = WriteFile(file, bytes.data(), static_cast<DWORD>(count), &written, nullptr)
        && written == static_cast<DWORD>(count) && FlushFileBuffers(file);
    CloseHandle(file);
    if (ok && MoveFileExW(temp.c_str(), path.c_str(), MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH))
        return true;
    DeleteFileW(temp.c_str());
    return false;
}

inline wstring read(const wstring &path) {
    HANDLE file = CreateFileW(path.c_str(), GENERIC_READ, FILE_SHARE_READ, nullptr,
        OPEN_EXISTING, FILE_FLAG_SEQUENTIAL_SCAN, nullptr);
    if (file == INVALID_HANDLE_VALUE) return L"error";
    LARGE_INTEGER size{};
    DWORD count = 0;
    if (GetFileType(file) == FILE_TYPE_DISK && GetFileSizeEx(file, &size) &&
        size.QuadPart > 0 && size.QuadPart <= limit)
        count = static_cast<DWORD>(size.QuadPart);
    std::string bytes(count, '\0');
    DWORD n = 0;
    bool ok = count && ReadFile(file, bytes.data(), count, &n, nullptr) && n == count;
    CloseHandle(file);
    if (!ok) return L"error";
    int length = MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, bytes.data(), count, nullptr, 0);
    if (!length) return L"error";
    wstring json(length, L'\0');
    if (!MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, bytes.data(), count, json.data(), length))
        return L"error";
    if (json.find(L'\0') != wstring::npos) return L"error";
    if (json.front() == 0xfeff) json.erase(0, 1);
    return L"json:" + json;
}

inline wstring choose(HWND window, const wstring &request) {
    const bool save = request.compare(0, 5, L"save:") == 0;
    std::vector<wchar_t> path(32768, 0);
    if (save) wcscpy_s(path.data(), path.size(), L"rokada-profile.json");
    OPENFILENAMEW dialog{};
    dialog.lStructSize = sizeof(dialog);
    dialog.hwndOwner = window;
    dialog.lpstrFilter = L"Копия Рокады (*.json)\0*.json\0\0";
    dialog.lpstrFile = path.data();
    dialog.nMaxFile = static_cast<DWORD>(path.size());
    dialog.lpstrDefExt = L"json";
    dialog.lpstrTitle = save ? L"Сохранить копию Рокады" : L"Выбрать копию Рокады";
    dialog.Flags = OFN_EXPLORER | OFN_NOCHANGEDIR | OFN_PATHMUSTEXIST | OFN_HIDEREADONLY
        | (save ? OFN_OVERWRITEPROMPT : OFN_FILEMUSTEXIST);
    if (!(save ? GetSaveFileNameW(&dialog) : GetOpenFileNameW(&dialog)))
        return CommDlgExtendedError() ? L"error" : L"cancel";
    if (_wcsicmp(PathFindExtensionW(path.data()), L".json") != 0) return L"error";
    if (!save) return read(path.data());
    return write(path.data(), request.substr(5)) ? L"saved" : L"error";
}
} // namespace files
