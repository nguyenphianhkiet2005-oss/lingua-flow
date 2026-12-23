#!/usr/bin/env python3
"""Export only the three named screenshots from the successful starter UI test.

No xcresult bundle, logs, test recordings, or seeded lesson data are uploaded.
The self-test uses synthetic PNGs solely to validate the exporter.
"""
import json
from pathlib import Path
import shutil
import struct
import sys
import tempfile
import zlib

NAMES = {
    "Original offline starter bilingual lesson": ("lesson-portrait", True),
    "Original offline starter word review": ("review-portrait", True),
    "Original offline starter landscape": ("lesson-landscape", False),
}
PNG = b"\x89PNG\r\n\x1a\n"


def export(source, destination, family):
    source, destination = Path(source), Path(destination)
    if family not in ("iPhone", "iPad"):
        raise ValueError("Unknown simulator family")
    manifest = json.loads((source / "manifest.json").read_text())
    selected = {}
    for test in manifest:
        for entry in test.get("attachments", []):
            name = entry.get("suggestedHumanReadableName", "")
            for prefix, (slug, portrait) in NAMES.items():
                variants = (prefix, prefix.replace(" ", "_"))
                if not any(name == p or name.startswith(p + "_") or name == p + ".png" for p in variants):
                    continue
                if "OfflineStarterUITests/testOneTapStarterAndWordReview" not in test.get("testIdentifier", ""):
                    raise ValueError("Named starter screenshot from unexpected test")
                if entry.get("isAssociatedWithFailure", False) or slug in selected:
                    raise ValueError("Failed or duplicated starter screenshot")
                filename = entry.get("exportedFileName", "")
                if not filename or Path(filename).name != filename:
                    raise ValueError("Invalid exported path")
                item = source / filename
                if item.is_symlink() or not item.is_file() or item.stat().st_size > 8 * 1024 * 1024:
                    raise ValueError("Missing or oversized screenshot")
                with item.open("rb") as handle:
                    header = handle.read(24)
                if len(header) != 24 or header[:8] != PNG or header[12:16] != b"IHDR":
                    raise ValueError("Expected screenshot PNG")
                width, height = struct.unpack(">II", header[16:24])
                if min(width, height) < 320 or (height <= width if portrait else width <= height):
                    raise ValueError(f"Unexpected screenshot geometry: {width}x{height}")
                selected[slug] = (item, width, height)
    if len(selected) != len(NAMES):
        raise ValueError(f"Expected all three starter screenshots, found {sorted(selected)}")
    destination.mkdir(parents=True, exist_ok=True)
    for slug, (path, width, height) in selected.items():
        out = destination / f"{family}-{slug}.png"
        shutil.copyfile(path, out)
        print(f"STARTER_SCREENSHOT {out.name} {width}x{height}")


def self_test():
    def png(width, height):
        def chunk(kind, data):
            return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
        return (PNG + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
                + chunk(b"IDAT", zlib.compress((b"\0" * (width * 3 + 1)) * height))
                + chunk(b"IEND", b""))

    with tempfile.TemporaryDirectory() as temp:
        source = Path(temp) / "source"
        target = Path(temp) / "target"
        source.mkdir()
        entries = []
        for index, (name, (_, portrait)) in enumerate(NAMES.items()):
            filename = f"{index}.png"
            (source / filename).write_bytes(png(400, 800) if portrait else png(800, 400))
            entries.append({"suggestedHumanReadableName": (name.replace(" ", "_") if index == 2 else name) + "_0_UUID.png",
                            "exportedFileName": filename, "isAssociatedWithFailure": False})
        entries.append({"suggestedHumanReadableName": "unrelated", "exportedFileName": "never-copy.txt"})
        manifest = source / "manifest.json"
        def write():
            manifest.write_text(json.dumps([{"testIdentifier": "OfflineStarterUITests/testOneTapStarterAndWordReview()",
                                              "attachments": entries}]))
        write()
        export(source, target, "iPhone")
        assert sorted(p.name for p in target.iterdir()) == [
            "iPhone-lesson-landscape.png", "iPhone-lesson-portrait.png", "iPhone-review-portrait.png"]
        # No output from an incomplete, failed, duplicate or unsafe manifest.
        for bad_entry in (dict(entries[0], exportedFileName="../bad.png"),
                          dict(entries[0], isAssociatedWithFailure=True),
                          dict(entries[0])):
            entries.append(bad_entry)
            write()
            try:
                export(source, Path(temp) / "rejected", "iPad")
            except ValueError:
                assert not (Path(temp) / "rejected").exists()
            else:
                raise AssertionError("Unsafe/duplicate manifest accepted")
            entries.pop()
        entries.pop(0)
        write()
        try:
            export(source, Path(temp) / "rejected", "iPad")
        except ValueError:
            assert not (Path(temp) / "rejected").exists()
        else:
            raise AssertionError("Missing screenshot accepted")
    print("Starter screenshot exporter self-test passed (synthetic PNGs only)")


if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        self_test()
    elif len(sys.argv) == 4:
        export(*sys.argv[1:])
    else:
        raise SystemExit("usage: export-starter-screenshots.py ATTACHMENTS OUTPUT iPhone|iPad")
