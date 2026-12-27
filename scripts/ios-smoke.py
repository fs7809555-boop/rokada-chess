"""Run the real bundled WKWebView on the iOS simulator, then kill and relaunch."""
import base64
import gzip
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

udid = sys.argv[1]
bundle = "dev.rokada.chess"
evidence = Path("build/ios-evidence")
evidence.mkdir(exist_ok=True, parents=True)


def sim(*args, check=True, timeout=150):
    return subprocess.run(["xcrun", "simctl", args[0], udid, *args[1:]], check=check,
                          text=True, capture_output=True, timeout=timeout).stdout.strip()


def snap(name):
    try:
        sim("io", "screenshot", str(evidence / (name + ".png")), check=False, timeout=40)
    except subprocess.TimeoutExpired:
        print("Simulator screenshot unavailable at", name, flush=True)


app = "build/ios-sim/Build/Products/Debug-iphonesimulator/Rokada.app"
sim("install", app, timeout=120)
docs = Path(sim("get_app_container", bundle, "data")) / "Documents"
docs.mkdir(exist_ok=True)
shutil.copy("ios/Tests/Smoke.js", docs)
stages = set()
pictures = {"game", "coach", "school", "lesson", "appearance", "backup", "paused", "restored"}
try:
    print("Debug simulator application", sim("launch", bundle, "--rokada-check"), flush=True)
    until = time.monotonic() + 610
    while time.monotonic() < until:
        for path in sorted(docs.glob("*.txt"), key=lambda file: file.stat().st_mtime):
            key = path.stem
            if key in stages:
                continue
            stages.add(key)
            msg = path.read_text()
            print("iOS", key, msg, flush=True)
            if key == "fail":
                raise RuntimeError(msg)
            if key in pictures:
                snap(key)
            if key == "background":
                sim("launch", "com.apple.Preferences", timeout=175)
                time.sleep(2.5)
                sim("launch", bundle, timeout=175)
            if key == "restart":
                sim("terminate", bundle)
                time.sleep(1)
                sim("launch", bundle, "--rokada-check", "--resume")
        if "success" in stages:
            break
        time.sleep(0.15)
    required = pictures | {"profile", "background", "restart", "success"}
    if not required.issubset(stages):
        raise RuntimeError("Missing simulator milestones: " + str(required.difference(stages)))
    compressed = json.loads((docs / "test-compressed.json").read_text())
    assert compressed["app"] == "Rokada" and compressed["format"] == 2
    assert compressed["codec"] == "gzip+base64"
    assert json.loads(gzip.decompress(base64.b64decode(compressed["data"]))) == {"name": "Проверка", "ok": True}
    print("Stockfish, OpenUI, game, pause, school, compressed profile and restart verified on iOS", flush=True)
finally:
    snap("last")
    for path in docs.glob("*.txt"):
        shutil.copy(path, evidence)
    try:
        log = sim("spawn", "log", "show", "--last", "2m", "--style", "compact",
                  "--predicate", 'process == "Rokada"', check=False, timeout=30)
        (evidence / "simulator.log").write_text(log[-180000:])
        print("\n".join(line for line in log.splitlines() if "Rokada [" in line)[-3000:])
    except subprocess.TimeoutExpired:
        print("Collecting optional simulator logs took too long")
