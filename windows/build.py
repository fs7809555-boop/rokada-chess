"""Build the portable application in a Visual Studio x64 developer prompt."""
from pathlib import Path
import ctypes as c
import hashlib
import json
import os
import struct
import subprocess as sp
import sys

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
WEB = ROOT / 'build/windows-web'
OUT = ROOT / 'build/windows'
WORK = ROOT / 'build/win-obj'
SDK = ROOT / 'build/sdk/Microsoft.Web.WebView2/build/native'
for folder in [OUT, WORK]:
    folder.mkdir(exist_ok=True, parents=True)
if sys.platform != 'win32' or c.sizeof(c.c_void_p) != 8:
    sys.exit('Use 64-bit Python on Windows 10/11.')
version = json.loads((ROOT / 'package.json').read_text('utf8'))['version']
dos_version = version.replace('.', ',') + ',0'
name = 'rokada-' + version + '-windows-x64.exe'
assert (WEB / 'index.html').is_file()
assert (WEB / 'engine/stockfish-19-lite-single.wasm').is_file()
assert (SDK / 'x64/WebView2LoaderStatic.lib').is_file(), 'Restore the official WebView2 SDK first.'

# Windows' built-in Compression API creates a self-contained buffer per asset.
# The WebView asks for each file separately. In particular the 7+ MB engine
# stays compressed until a game or an analysis actually starts.
cabinet = c.WinDLL('cabinet', use_last_error=True)
ptr, size = c.c_void_p, c.c_size_t
cabinet.CreateCompressor.argtypes = [c.c_ulong, ptr, c.POINTER(ptr)]
cabinet.Compress.argtypes = [ptr, ptr, size, ptr, size, c.POINTER(size)]
cabinet.CloseCompressor.argtypes = [ptr]


def pack(data):
    handle, required = ptr(), size()
    if not cabinet.CreateCompressor(2, None, c.byref(handle)):  # COMPRESS_ALGORITHM_MSZIP
        raise c.WinError(c.get_last_error())
    try:
        if len(data) < 128:
            return data, False
        cabinet.Compress(handle, data, len(data), None, 0, c.byref(required))
        if not required.value:
            raise c.WinError(c.get_last_error())
        buf = c.create_string_buffer(required.value)
        if not cabinet.Compress(handle, data, len(data), buf, len(buf), c.byref(required)):
            raise c.WinError(c.get_last_error())
        if required.value < len(data):
            return buf.raw[:required.value], True
        return data, False
    finally:
        cabinet.CloseCompressor(handle)


# Windows reads PNG frames embedded in an ICO directly.
png = (ROOT / 'scripts/pages/rokada-192.png').read_bytes()
assert struct.unpack('>II', png[16:24]) == (192, 192)
icon = struct.pack('<HHHBBBBHHII', 0, 1, 1, 192, 192, 0, 0, 1, 32, len(png), 22) + png
(WORK / 'rokada.ico').write_bytes(icon)
rc = [f'''#pragma code_page(65001)
#include <winver.h>
1 ICON "rokada.ico"
1 VERSIONINFO
FILEVERSION {dos_version}
PRODUCTVERSION {dos_version}
FILEOS VOS_NT_WINDOWS32
FILETYPE VFT_APP
BEGIN
 BLOCK "StringFileInfo"
 BEGIN
  BLOCK "041904b0"
  BEGIN
   VALUE "FileDescription", "Рокада · шахматы и школа"
   VALUE "ProductName", "Рокада"
   VALUE "FileVersion", "{version}.0"
   VALUE "ProductVersion", "{version}.0"
   VALUE "OriginalFilename", "{name}"
   VALUE "LegalCopyright", "GPL-3.0-or-later"
  END
 END
 BLOCK "VarFileInfo"
 BEGIN
  VALUE "Translation", 0x419, 1200
 END
END''']
types = {
    '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
    '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png',
    '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml',
    '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.wav': 'audio/wav',
}
sp.run(['node', 'windows/pack-art.mjs'], check=True)
assets = ['#pragma once', 'static constexpr Asset assets[] = {']
total = packed = 0
for i, path in enumerate(sorted(p for p in WEB.rglob('*') if p.is_file()), start=101):
    url = '/' + path.relative_to(WEB).as_posix()
    encoded = WORK / 'art' / (path.name + '.webp')
    resource = encoded if path.parent == WEB / 'art' and encoded.is_file() else path
    content = resource.read_bytes()
    if not content:
        raise ValueError(url + ' is empty')
    data, compressed = pack(content)
    filename = f'file{i}.dat'
    (WORK / filename).write_bytes(data)
    rc.append(f'{i} RCDATA "{filename}"')
    mime = types.get(resource.suffix.lower(), 'application/octet-stream')
    assets.append(f'  {{L{json.dumps(url)}, L"{mime}", {i}, {len(content)}, {str(compressed).lower()}}},')
    total += len(content)
    packed += len(data)
assets.append('};')
(WORK / 'assets.rc').write_text('\n'.join(rc) + '\n', encoding='utf8')
(WORK / 'assets.h').write_text('\n'.join(assets) + '\n', encoding='utf8')
print(f'Offline files: {len(assets)-3}, {total:,} bytes -> {packed:,} bytes')
sp.run(['rc.exe', '/nologo', '/foassets.res', 'assets.rc'], cwd=WORK, check=True)
sp.run(['cl.exe', '/nologo', '/std:c++17', '/EHsc', '/W4', '/O2', '/MT', '/utf-8',
        '/DUNICODE', '/D_UNICODE', '/guard:cf', '/I' + str(SDK / 'include'), '/I.',
        str(ROOT / 'windows/main.cpp'), 'assets.res', '/Fe:' + str(OUT / name),
        '/link', '/SUBSYSTEM:WINDOWS', '/DYNAMICBASE', '/NXCOMPAT', '/HIGHENTROPYVA',
        '/OPT:REF', '/OPT:ICF', '/guard:cf', '/Brepro', str(SDK / 'x64/WebView2LoaderStatic.lib'),
        'user32.lib', 'gdi32.lib', 'shlwapi.lib', 'shell32.lib', 'ole32.lib', 'oleaut32.lib',
        'advapi32.lib', 'version.lib', 'comdlg32.lib', 'cabinet.lib', 'dwmapi.lib',
        'runtimeobject.lib', 'uuid.lib'], cwd=WORK, check=True)
exe = (OUT / name).read_bytes()
assert exe.startswith(b'MZ') and len(exe) < 20 * 1024**2
digest = hashlib.sha256(exe).hexdigest()
(OUT / 'SHA256SUMS.txt').write_bytes(f'{digest}  {name}\n'.encode('ascii'))
print(f'{name}   {len(exe):,} bytes   SHA256 {digest}')
