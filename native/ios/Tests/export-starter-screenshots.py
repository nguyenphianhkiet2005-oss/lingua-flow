#!/usr/bin/env python3
"""Export only the three named screenshots from the successful starter UI test.

No xcresult bundle, logs, test recordings, or seeded lesson data are uploaded.
The self-test uses synthetic PNGs solely to validate the exporter.
"""
import json
import re
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
import zlib

NAMES = {
    "Original offline starter bilingual lesson": ("lesson-portrait", True),
    "Original offline starter word review": ("review-portrait", True),
    "Original offline starter landscape": ("lesson-landscape", False),
}
PNG = b"\x89PNG\r\n\x1a\n"


def png_geometry(path):
    # Read the camera/display orientation; raw pixel dimensions alone are not
    # enough. Never guess the rotation from the requested device orientation.
    orientation = 1
    seen_orientation = False
    width = height = 0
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
            if kind == b"IHDR":
                if len(data) != 13 or width:
                    raise ValueError("Invalid PNG IHDR")
                width, height = struct.unpack_from(">II", data)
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
                        if seen_orientation or orientation not in (1, 3, 6, 8):
                            raise ValueError("Unsupported or repeated screenshot EXIF orientation")
                        seen_orientation = True
            if kind == b"IEND":
                if min(width, height) < 320:
                    raise ValueError("Invalid screenshot dimensions")
                return width, height, orientation


def collect(source, family):
    source = Path(source)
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
                width, height, orientation = png_geometry(item)
                selected[slug] = (item, width, height, orientation, portrait)
                print(f"RAW_STARTER_SCREENSHOT {family}-{slug} {width}x{height} orientation={orientation}")
    if len(selected) != len(NAMES):
        raise ValueError(f"Expected all three starter screenshots, found {sorted(selected)}")
    return selected


def normalize_on_mac(source, target):
    helper = Path(__file__).with_name("normalize-screen-png.swift")
    subprocess.run(["xcrun", "swift", str(helper), str(source), str(target)], check=True)


def validate_content(slug, text):
    # Run only on the authored starter screenshots, never user lessons.
    words = " ".join(re.findall(r"[a-z0-9]+", text.lower()))
    if slug.startswith("lesson-"):
        required = ("choose read access", "read reports no admin",
                    "if someone only reads reports", "not admin access")
        if "limit permissions" in words:
            raise ValueError("Unexpected prior/later slide in " + slug)
    elif slug == "review-portrait":
        required = ("someone", "if someone only reads reports")
    else:
        raise ValueError("Unknown starter screenshot " + slug)
    if not all(part in words for part in required):
        raise ValueError("Missing authored slide or learning context in " + slug)


def validate_on_mac(path, slug):
    helper = Path(__file__).with_name("read-screen-text.swift")
    result = subprocess.check_output(["xcrun", "swift", str(helper), str(path)], text=True)
    validate_content(slug, result)
    print(f"STARTER_SCREENSHOT_CONTENT {slug} authored visual check passed", flush=True)


def export(source, destination, family, normalize=normalize_on_mac, validate=None):
    selected = collect(source, family)
    destination = Path(destination)
    # EXIF-aware display geometry must match the intended orientation before
    # any transform. The previous clipped app snapshot (landscape pixels +
    # orientation 8) remains rejected. No crop, resizing or guessed rotation.
    for slug, (_, width, height, orientation, portrait) in selected.items():
        w, h = (height, width) if orientation in (6, 8) else (width, height)
        if (h <= w if portrait else w <= h):
            raise ValueError(f"Unexpected displayed screenshot geometry: {slug} {w}x{h} from orientation {orientation}")
    with tempfile.TemporaryDirectory() as tmp:
        staged = Path(tmp)
        for slug, (path, width, height, orientation, _) in selected.items():
            out = staged / f"{family}-{slug}.png"
            if orientation == 1:
                shutil.copyfile(path, out)
            else:
                normalize(path, out)
            expected = (height, width, 1) if orientation in (6, 8) else (width, height, 1)
            if png_geometry(out) != expected:
                raise ValueError("Orientation normalization changed dimensions or retained rotation metadata")
            if validate is not None:
                validate(out, slug)
            print(f"STARTER_SCREENSHOT {out.name} {expected[0]}x{expected[1]}")
        destination.mkdir(parents=True, exist_ok=True)
        for out in staged.iterdir():
            shutil.copyfile(out, destination / out.name)


def quarantine(source, destination, family):
    # Only the same three successful-test attachments, never a result bundle.
    # Keep raw bytes separately marked as diagnostics, not listing assets.
    selected = collect(source, family)
    destination = Path(destination)
    destination.mkdir(parents=True, exist_ok=True)
    for slug, (path, _, _, _, _) in selected.items():
        shutil.copyfile(path, destination / f"UNVERIFIED-{family}-{slug}.png")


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
        def reject_visual(path, slug):
            raise ValueError("Wrong authored slide")
        try:
            export(source, Path(temp) / "wrong-content", "iPhone", validate=reject_visual)
        except ValueError:
            assert not (Path(temp) / "wrong-content").exists()
        else:
            raise AssertionError("Wrong visual content exported as candidate")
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
        # A screen screenshot may have portrait raw pixels with rotation 8.
        # Inject a stub only to exercise exporter control flow on Linux.
        # macOS native ImageIO conversion is verified by the simulator job.
        (source / "2.png").write_bytes(png(400, 800, 8))
        calls = []
        def normalize_stub(path, out):
            calls.append(path.name)
            out.write_bytes(png(800, 400, 1))
        export(source, Path(temp) / "normalized", "iPad", normalize_stub)
        assert calls == ["2.png"]
        assert png_geometry(Path(temp) / "normalized/iPad-lesson-landscape.png") == (800, 400, 1)
        def wrong_size(path, out):
            out.write_bytes(png(900, 400, 1))
        try:
            export(source, Path(temp) / "wrong-size", "iPad", wrong_size)
        except ValueError:
            assert not (Path(temp) / "wrong-size").exists()
        else:
            raise AssertionError("Size-changing normalization accepted")
        quarantine(source, Path(temp) / "diagnostic", "iPad")
        assert (Path(temp) / "diagnostic/UNVERIFIED-iPad-lesson-landscape.png").read_bytes() == (source / "2.png").read_bytes()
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
    correct = "02 / Choose read access\nRead reports | No admin\nIf someone only reads reports, give them read access, not admin access."
    validate_content("lesson-portrait", correct)
    validate_content("lesson-landscape", correct + "\nRemove temporary access when the task is done.")
    validate_content("review-portrait", "someone\nIf someone only reads reports")
    for bad in ("01 / Limit permissions\nIf someone only reads reports, give them read access, not admin access.", correct + "\n01 / Limit permissions", "03 / Remove temporary access"):
        try:
            validate_content("lesson-portrait", bad)
        except ValueError:
            pass
        else:
            raise AssertionError("Misaligned starter screenshot accepted")
    print("Starter screenshot exporter self-test passed (synthetic PNGs and OCR strings only)")


if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        self_test()
    elif len(sys.argv) == 5 and sys.argv[1] == "--quarantine":
        quarantine(*sys.argv[2:])
    elif len(sys.argv) == 4:
        export(*sys.argv[1:], validate=validate_on_mac)
    else:
        raise SystemExit("usage: export-starter-screenshots.py ATTACHMENTS OUTPUT iPhone|iPad")
