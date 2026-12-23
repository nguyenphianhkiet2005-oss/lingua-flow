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


def validate_png_orientation(path):
    # Screenshot exports can have landscape-sized IHDR but a rotated eXIf
    # payload. Such a file can show clipped/sideways content on Store previews.
    # Reject rather than rotate/crop an image and conceal a simulator problem.
    with path.open("rb") as handle:
        if handle.read(8) != PNG:
            raise ValueError("Expected screenshot PNG")
        while True:
            header = handle.read(8)
            if len(header) != 8:
                raise ValueError("Truncated PNG")
            length, kind = struct.unpack(">I4s", header)
            if length > 8 * 1024 * 1024:
                raise ValueError("Oversized PNG chunk")
            data = handle.read(length)
            crc = handle.read(4)
            if len(data) != length or len(crc) != 4:
                raise ValueError("Truncated PNG chunk")
            if kind == b"eXIf":
                if len(data) < 8 or data[:2] not in (b"II", b"MM"):
                    raise ValueError("Malformed screenshot EXIF")
                endian = "<" if data[:2] == b"II" else ">"
                magic, offset = struct.unpack_from(endian + "HI", data, 2)
                if magic != 42 or offset + 2 > len(data):
                    raise ValueError("Malformed screenshot EXIF directory")
                count = struct.unpack_from(endian + "H", data, offset)[0]
                if offset + 2 + count * 12 > len(data):
                    raise ValueError("Truncated screenshot EXIF directory")
                for i in range(count):
                    pos = offset + 2 + i * 12
                    tag, typ, n = struct.unpack_from(endian + "HHI", data, pos)
                    if tag == 274:
                        if typ != 3 or n != 1:
                            raise ValueError("Malformed screenshot EXIF orientation")
                        orientation = struct.unpack_from(endian + "H", data, pos + 8)[0]
                        if orientation != 1:
                            raise ValueError(f"Rotated screenshot EXIF orientation {orientation}; retake on simulator")
            if kind == b"IEND":
                return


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
                validate_png_orientation(item)
                selected[slug] = (item, width, height)
    if len(selected) != len(NAMES):
        raise ValueError(f"Expected all three starter screenshots, found {sorted(selected)}")
    destination.mkdir(parents=True, exist_ok=True)
    for slug, (path, width, height) in selected.items():
        out = destination / f"{family}-{slug}.png"
        shutil.copyfile(path, out)
        print(f"STARTER_SCREENSHOT {out.name} {width}x{height}")


def self_test():
    def png(width, height, orientation=None):
        def chunk(kind, data):
            return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
        return (PNG + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
                + (chunk(b"eXIf", b"II" + struct.pack("<HIH", 42, 8, 1)
                             + struct.pack("<HHIHHI", 274, 3, 1, orientation, 0, 0))
                   if orientation is not None else b"")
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
        # Geometry alone is insufficient: a landscape PNG with EXIF 8
        # passed the former exporter, even though its content is sideways.
        (source / "2.png").write_bytes(png(800, 400, 8))
        try:
            export(source, Path(temp) / "rotated", "iPad")
        except ValueError as exc:
            assert "orientation 8" in str(exc)
            assert not (Path(temp) / "rotated").exists()
        else:
            raise AssertionError("Rotated EXIF accepted")
        (source / "2.png").write_bytes(png(800, 400, 1))
        export(source, Path(temp) / "identity", "iPad")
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
