"""Write an authored test lesson to an empty, dedicated simulator sandbox only.

No test lesson or debug import code is included in the shipping app.
"""
import json
import pathlib
import re
import shutil
import subprocess
import sys
import uuid

if len(sys.argv) not in (2, 3) or (len(sys.argv) == 3 and sys.argv[2] != "--with-source-only"):
    raise SystemExit("usage: seed-ui-lesson.py <booted simulator UDID> [--with-source-only]")
with_source_only = len(sys.argv) == 3
udid = str(uuid.UUID(sys.argv[1])).upper()
devices = json.loads(subprocess.check_output(["xcrun", "simctl", "list", "devices", "booted", "-j"], text=True))["devices"]
if not any(d["udid"] == udid for group in devices.values() for d in group):
    raise SystemExit("Expected a booted simulator")
container = pathlib.Path(subprocess.check_output([
    "xcrun", "simctl", "get_app_container", udid, "org.linguaflow.candidate", "data"
], text=True).strip()).resolve()
if "CoreSimulator" not in container.parts:
    raise SystemExit("Refusing to write outside CoreSimulator")
root = container / "Library" / "Application Support" / "LinguaFlow"
root.mkdir(parents=True, exist_ok=True)
if any(root.iterdir()):
    raise SystemExit("Refusing to overwrite an existing lesson or media")
fixture = pathlib.Path(__file__).resolve().parent / "GeneratedFixture"

def parse(path):
    def seconds(s):
        h, m, rest = s.split(":")
        return int(h) * 3600 + int(m) * 60 + float(rest.replace(",", "."))
    result = []
    for index, chunk in enumerate(re.split(r"\n\s*\n", path.read_text(encoding="utf-8").strip())):
        number, timing, *lines = chunk.splitlines()
        assert int(number) == index + 1
        start, end = timing.split(" --> ")
        result.append({"id": str(index), "start": seconds(start), "end": seconds(end), "text": "\n".join(lines)})
    return result

en, vi = parse(fixture / "en.srt"), parse(fixture / "vi.srt")
assert len(en) == len(vi) == 2
assert all((a["start"], a["end"]) == (b["start"], b["end"]) for a, b in zip(en, vi))
lesson = {"mediaName": "ui-authored.wav", "title": "Original speech UI fixture", "english": en,
          "vietnamese": vi, "position": 0, "saved": []}
shutil.copyfile(fixture / "original.wav", root / lesson["mediaName"])
for file in ("lesson.json", lesson["mediaName"] + ".json"):
    (root / file).write_text(json.dumps(lesson, ensure_ascii=False), encoding="utf-8")
if with_source_only:
    # Independent lesson with the same original media/timing and no target
    # track. The target can enter only through the visible paste sheet.
    source_only = {**lesson, "mediaName": "ui-source-only.wav",
                   "title": "Original English-only UI fixture", "vietnamese": [], "saved": []}
    shutil.copyfile(fixture / "original.wav", root / source_only["mediaName"])
    (root / (source_only["mediaName"] + ".json")).write_text(
        json.dumps(source_only, ensure_ascii=False), encoding="utf-8")
print("NATIVE_UI_FIXTURE", udid, "two aligned authored cues", "with source-only lesson" if with_source_only else "")
