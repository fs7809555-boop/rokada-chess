"""Install a test-signed build on a disposable Android emulator and exercise its UI."""
from pathlib import Path
from subprocess import check_output as run, CalledProcessError
from xml.etree import ElementTree
import json
import gzip
import base64
import os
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

def recover_pixel_launcher(root):
    # Some GitHub Android 15 images show this system dialog on cold boot.
    # Only dismiss the unrelated launcher dialog on the disposable runner.
    # Never dismiss an ANR from the app under test.
    if os.getenv('GITHUB_ACTIONS') != 'true':
        return False
    title = root.find(".//node[@resource-id='android:id/alertTitle']")
    button = root.find(".//node[@resource-id='android:id/aerr_close']")
    if title is None or button is None or title.get('package') != 'android':
        return False
    if title.get('text') != "Pixel Launcher isn't responding" or button.get('text') != 'Close app':
        return False
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", button.get("bounds")))
    if adb('shell', 'getprop', 'ro.kernel.qemu').strip() != b'1':
        return False
    print("Restarting the stalled Pixel Launcher on the disposable emulator", flush=True)
    adb("shell", "input", "tap", str((x1+x2)//2), str((y1+y2)//2))
    return True


def find(phrase, timeout=60, exact=False):
    until = time.monotonic() + timeout
    while time.monotonic() < until:
        try:
            adb("shell", "uiautomator", "dump", "/sdcard/rokada-dump.xml")
            data = adb("exec-out", "cat", "/sdcard/rokada-dump.xml")
            (OUT / "last.xml").write_bytes(data)
            root = ElementTree.fromstring(data)
            if recover_pixel_launcher(root):
                time.sleep(1)
                continue
            for node in root.iter("node"):
                text = node.get("text", "") + node.get("content-desc", "")
                if (text.strip().casefold() == phrase.casefold() if exact else phrase in text):
                    print("Rendered:", phrase)
                    return node.get("bounds")
        except (CalledProcessError, ElementTree.ParseError):
            pass
        time.sleep(1)
    raise RuntimeError("Missing UI: " + phrase)

def tap(phrase, exact=False):
    rect = find(phrase, exact=exact)
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", rect))
    print("Tap", phrase, rect, flush=True)
    adb("shell", "input", "tap", str((x1+x2)//2), str((y1+y2)//2))

def launch(apk):
    if apk:
        adb("install", "-r", apk, timeout=120)
    adb("shell", "am", "start", "-W", "-n", APP + "/.MainActivity", timeout=90)


def board():
    # Ignore buttons in the move list and compare actual board pieces.
    xml = ElementTree.parse(OUT / 'last.xml')
    squares = set()
    for node in xml.iter("node"):
        value = (node.get("text", "") + node.get("content-desc", "")).strip()
        if re.match(r"^[a-h][1-8], ", value):
            squares.add(value)
    return squares


def open_backup():
    tap('Настройки', exact=True)
    find('Темп бота')
    tap('Резервная копия', exact=True)
    find('Сжимать файл')
    find('Сохранить в файл')


def from_copy(filename):
    payload = adb('exec-out', 'cat', '/sdcard/Download/' + filename)
    envelope = json.loads(payload)
    assert envelope['app'] == 'Rokada' and envelope['format'] == 2
    assert envelope['codec'] == 'gzip+base64'
    data = json.loads(gzip.decompress(base64.b64decode(envelope['data'])))
    print('Compact snapshot', len(payload), 'bytes', flush=True)
    return data


def close_settings():
    # Back goes from a nested preference to the main settings, then to the board.
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
    find('Темп бота')
    tap('Закрыть', exact=True)


def backup_flow():
    # The stock emulator uses an English system DocumentsUI.
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
    tap('Игра', exact=True)
    open_backup()
    tap('Сохранить в файл')
    tap('Save', exact=True)
    find('Копия сохранена')
    snap('9-backup')
    names = adb('shell', 'ls', '/sdcard/Download/').decode('utf-8').splitlines()
    filename = next(n for n in names if re.fullmatch(r'rokada-\d{4}-\d{2}-\d{2}\.json', n))
    data = from_copy(filename)
    assert data['app'] == 'Rokada' and 'coach' not in data
    assert data['school']['marks']['l:e4']['clean'] == 1
    # Prove this is a real restore by changing a preference after export.
    assert data['options']['sound'] is True
    close_settings()
    tap('Отключить звук', exact=True)
    find('Включить звук', exact=True)
    open_backup()
    tap('Выбрать копию')
    # DocumentsUI also has a separate “Preview the file <filename>” action.
    tap(filename, exact=True)
    find('Заменить прогресс?')
    snap('10-confirm')
    tap('Заменить', exact=True)
    # The game remains accessible behind a dialog. Wait for the changed
    # preference to reload before tapping any navigation below the sheet.
    find('Отключить звук', exact=True)
    snap('11-reloaded')
    tap('Школа', exact=True)
    find('Светлый угол')
    snap('12-restored')
    print("Android document picker backup and restore verified")


def profile_flow(apk):
    """The uninstall test is restricted to this project's throwaway GitHub emulator."""
    if (os.getenv('GITHUB_ACTIONS') != 'true' or apk != 'build/test.apk' or
            adb('shell', 'getprop', 'ro.kernel.qemu').strip() != b'1' or
            not adb('get-serialno').strip().startswith(b'emulator-')):
        raise RuntimeError('Expected a disposable GitHub emulator for the reinstall check')
    tap('Игра', exact=True)
    tap('Настройки', exact=True)
    tap('Оформление', exact=True)
    find('Пейзажи')
    snap('13-appearance')
    tap('Классика', exact=True)
    tap('Орех', exact=True)
    tap('Турнир', exact=True)
    snap('14-classic')
    close_settings()
    snap('15-walnut')
    open_backup()
    tap('Включить автокопию', exact=True)
    tap('Save', exact=True)
    find('Автокопия включена')
    snap('16-auto')
    filename = 'rokada-profile.json'
    first = from_copy(filename)
    assert first['options']['skin'] == 4 and first['options']['pieces'] == 1
    assert first['options']['sound'] is True
    assert first['school']['marks']['l:e4']['clean'] == 1
    close_settings()
    tap('Отключить звук', exact=True)
    find('Включить звук', exact=True)
    adb('shell','input','keyevent','KEYCODE_HOME')
    deadline = time.monotonic() + 16
    while time.monotonic() < deadline:
        try:
            last = from_copy(filename)
            if last['options']['sound'] is False:
                break
        except (json.JSONDecodeError, CalledProcessError):
            pass
        time.sleep(1)
    else:
        raise RuntimeError('The linked file did not refresh')
    assert last['created'] > first['created']
    print("Automatic document refresh verified", flush=True)
    # No -k. Demonstrate that only the exported document survives the clean reinstall.
    assert b'Success' in adb('uninstall', APP, timeout=90)
    assert last == from_copy(filename)
    launch(apk)
    find('Отключить звук', exact=True)
    open_backup()
    find('Включить автокопию')
    tap('Выбрать копию')
    tap(filename, exact=True)
    find('Заменить прогресс?')
    tap('Заменить', exact=True)
    find('Включить звук', exact=True)
    snap('17-after-reinstall')
    tap('Школа', exact=True)
    find('Светлый угол')
    snap('18-school-recovered')
    print("Autocopy survived uninstall. Restored a preference, appearance and lesson in a clean install", flush=True)


try:
    upgrade = len(sys.argv) == 3
    if upgrade:
        launch(sys.argv[1])
        tap("Отключить звук")
        tap("e2, Пешка, белые")
        tap("e4", exact=True)
        find("Ваш ход")
        find("e4, Пешка, белые")
        previous = board()
        assert len(previous) == 32
        snap("0-before-upgrade")
        adb("shell", "input", "keyevent", "KEYCODE_HOME")
        time.sleep(2)
    launch(sys.argv[-1] if len(sys.argv) > 1 else None)
    if upgrade:
        find("Продолжить игру")
        find("Включить звук")
        snap("0-after-upgrade")
        tap("Продолжить игру", exact=True)
        find("Ваш ход")
        find("e4, Пешка, белые")
        assert previous == board(), "Board changed during upgrade"
        print("Signed upgrade preserved the position, automatic pause and sound preference")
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
    tap("Школа", exact=True)
    find("Начать курс")
    snap("4-school")
    tap("Начать курс")
    find("Адрес клетки")
    snap("5-lesson")
    tap("e4", exact=True)
    find("Верно!")
    snap("6-lesson-done")
    tap("Дальше")
    find("Светлый угол")
    adb("shell", "input", "keyevent", "KEYCODE_BACK")
    find("Продолжить")
    tap("Дебюты", exact=True)
    find("Королевский гамбит")
    snap("7-openings")
    tap("Королевский гамбит")
    find("Все продолжения")
    snap("8-gambit")
    print("School, board interaction, progress and opening guide verified")
    if not upgrade:
        backup_flow()
        if os.getenv('ROKADA_TEST_REINSTALL') == 'true':
            profile_flow(sys.argv[-1])
finally:
    snap("last")
    (OUT / "android.log").write_bytes(adb("logcat", "-d", "-t", "1000"))
