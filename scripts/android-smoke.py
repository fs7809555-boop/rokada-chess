"""Install a test-signed build on a disposable Android emulator and exercise its UI."""
from pathlib import Path
from subprocess import check_output as run, CalledProcessError
from xml.etree import ElementTree
import re
import sys
import time

OUT = Path("build/smoke")
OUT.mkdir(parents=True, exist_ok=True)
APP = "dev.rokada.chess"


def adb(*args, timeout=30):
    return run(["adb", *args], timeout=timeout)

def snap(label):
    (OUT / (label + ".png")).write_bytes(adb("exec-out", "screencap", "-p"))

def find(phrase, timeout=45):
    until = time.monotonic() + timeout
    while time.monotonic() < until:
        try:
            adb("shell", "uiautomator", "dump", "/sdcard/rokada-dump.xml")
            data = adb("exec-out", "cat", "/sdcard/rokada-dump.xml")
            (OUT / "last.xml").write_bytes(data)
            root = ElementTree.fromstring(data)
            for node in root.iter("node"):
                text = node.get("text", "") + node.get("content-desc", "")
                if phrase in text:
                    print("Rendered:", phrase)
                    return node.get("bounds")
        except (CalledProcessError, ElementTree.ParseError):
            pass
        time.sleep(1)
    raise RuntimeError("Missing UI: " + phrase)

def tap(phrase):
    rect = find(phrase)
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", rect))
    adb("shell", "input", "tap", str((x1+x2)//2), str((y1+y2)//2))

try:
    if len(sys.argv)>1:
        adb("install", "-r", sys.argv[1], timeout=120)
    adb("shell", "am", "start", "-W", "-n", APP + "/.MainActivity", timeout=90)
    find("Рыжик")
    snap("1-game")
    tap("Тренер")
    tap("Какой ход лучше")
    find("Показать на доске")
    find("Stockfish 19")
    snap("2-coach")
    tap("Показать на доске")
    find("Рыжик")
    snap("3-hint")
finally:
    snap("last")
    (OUT / "android.log").write_bytes(adb("logcat", "-d", "-t", "1000"))
