"""Control the actual top-level native window on the disposable Windows runner."""
import ctypes as c
from ctypes import wintypes as w
import sys
import time

user = c.WinDLL('user32', use_last_error=True)
user.SetProcessDPIAware()
user.FindWindowW.restype = w.HWND
user.FindWindowW.argtypes = [w.LPCWSTR, w.LPCWSTR]
user.ShowWindow.argtypes = [w.HWND, c.c_int]
user.GetWindowThreadProcessId.argtypes = [w.HWND, c.POINTER(w.DWORD)]
user.GetWindowRect.argtypes = user.GetClientRect.argtypes = [w.HWND, c.POINTER(w.RECT)]
user.PostMessageW.argtypes = [w.HWND, w.UINT, w.WPARAM, w.LPARAM]
user.MoveWindow.argtypes = [w.HWND, c.c_int, c.c_int, c.c_int, c.c_int, w.BOOL]
hwnd = user.FindWindowW('RokadaChess.Desktop.2', None)
pid = w.DWORD()
if not hwnd or not user.GetWindowThreadProcessId(hwnd, c.byref(pid)) or pid.value != int(sys.argv[1]):
    raise RuntimeError('Test window not found')
command = sys.argv[2]
if command == 'close':
    assert user.PostMessageW(hwnd, 0x0010, 0, 0)
elif command in ('minimize', 'restore', 'maximize'):
    user.ShowWindow(hwnd, {'minimize':6, 'restore':9, 'maximize':3}[command])
elif command == 'resize':
    client, window = w.RECT(), w.RECT()
    assert user.GetClientRect(hwnd, c.byref(client)) and user.GetWindowRect(hwnd, c.byref(window))
    width = int(sys.argv[3]) + window.right - window.left - client.right
    height = int(sys.argv[4]) + window.bottom - window.top - client.bottom
    assert user.MoveWindow(hwnd, 0, 0, width, height, True)
else:
    raise ValueError(command)
time.sleep(0.25)
