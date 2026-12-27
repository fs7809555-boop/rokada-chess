"""Install a test-signed build on a disposable Android emulator and exercise its UI."""
from pathlib import Path
from subprocess import check_output as run, CalledProcessError
from xml.etree import ElementTree
import json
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

def find(phrase, timeout=45, exact=False):
    until = time.monotonic() + timeout
    while time.monotonic() < until:
        try:
            adb("shell", "uiautomator", "dump", "/sdcard/rokada-dump.xml")
            data = adb("exec-out", "cat", "/sdcard/rokada-dump.xml")
            (OUT / "last.xml").write_bytes(data)
            root = ElementTree.fromstring(data)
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
    # Scroll to the bottom of the settings sheet even on a compact phone.
    adb('shell', 'input', 'swipe', '547', '1750', '548', '600', '500')
    tap('Резервная копия', exact=True)
    find('Сохранить в файл')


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
    data = json.loads(adb('exec-out', 'cat', '/sdcard/Download/' + filename))
    assert data['app'] == 'Rokada' and 'coach' not in data
    assert data['school']['marks']['l:e4']['clean'] == 1
    # Prove this is a real restore by changing a preference after export.
    assert data['options']['sound'] is True
    adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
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


try:
    upgrade = len(sys.argv) >= 3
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
    launch(sys.argv[2] if upgrade else sys.argv[-1] if len(sys.argv) > 1 else None)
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
    if len(sys.argv) == 4:
        # The previous release now has a game in progress and a completed lesson.
        adb("shell", "input", "keyevent", "KEYCODE_HOME")
        time.sleep(2)
        launch(sys.argv[3])
        find("Продолжить игру")
        find("Включить звук")
        snap("9-upgraded-to-21")
        tap("Продолжить игру", exact=True)
        find("Ваш ход")
        find("e4, Пешка, белые")
        assert previous == board(), "Board changed during the 2.1 upgrade"
        tap("Школа", exact=True)
        find("Светлый угол")
        snap("10-preserved-school")
        tap("Тренер", exact=True)
        tap("Какой ход лучше")
        find("Показать на доске")
        find("Stockfish 19")
        snap("11-coach-21")
        tap("Игра", exact=True)
        tap("Настройки", exact=True)
        tap("Оформление", exact=True)
        find("Минимализм")
        snap("12-themes-21")
        print("Signed upgrades 1.0 > 2.0 > 2.1 preserved 32 pieces, sound, pause and school")
    elif not upgrade:
        backup_flow()
finally:
    snap("last")
    (OUT / "android.log").write_bytes(adb("logcat", "-d", "-t", "1000"))
