#!/usr/bin/env python3
"""Preflight exported starter PNGs for required App Store screenshot slots.

Checks Apple size classes, normalized orientation and opaque RGB PNG structure.
This is NOT content approval, source provenance, signing, or submission.
Run on unmodified artifacts from a successful exact-SHA simulator job.
"""
import pathlib
import runpy
import struct
import sys
import unittest
import zlib

# Apple Screenshot specifications, reviewed 2026-12-27:
# https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications
# Large Dynamic Island / large Face ID fallback; iPad 13-inch.
PORTRAIT = {
    "iPhone": {(1260, 2736), (1290, 2796), (1320, 2868),
               (1284, 2778), (1242, 2688)},
    "iPad": {(2064, 2752), (2048, 2732)},
}
SLUGS = ("lesson-portrait", "review-portrait", "lesson-landscape")
GEOMETRY = runpy.run_path(str(pathlib.Path(__file__).with_name(
    "export-starter-screenshots.py")))["png_geometry"]


def check_size(family, slug, geometry):
    width, height, orientation = geometry
    if orientation != 1:
        raise ValueError("PNG must already have normalized orientation")
    portrait = (height, width) if slug.endswith("landscape") else (width, height)
    if portrait not in PORTRAIT[family]:
        raise ValueError(f"{family}-{slug}: {width}x{height} does not fit required large display slot")
    return portrait


def verify_opaque_rgb(path):
    # CI exporter produces 8-bit RGB. Reject rather than convert alpha,
    # transparent palettes, or malformed chunks; never edit the screenshot.
    with path.open("rb") as stream:
        if stream.read(8) != b"\x89PNG\r\n\x1a\n":
            raise ValueError("Not a PNG")
        first = True
        idat = False
        while True:
            header = stream.read(8)
            if len(header) != 8:
                raise ValueError("Truncated PNG")
            length, kind = struct.unpack(">I4s", header)
            if length > 8 * 1024 * 1024:
                raise ValueError("Oversized PNG chunk")
            data, crc = stream.read(length), stream.read(4)
            if len(data) != length or len(crc) != 4 or zlib.crc32(kind + data) != struct.unpack(">I", crc)[0]:
                raise ValueError("Corrupt PNG chunk")
            if first:
                if kind != b"IHDR" or len(data) != 13 or data[8:10] != b"\x08\x02":
                    raise ValueError("Expected opaque 8-bit RGB PNG")
                first = False
            if kind == b"tRNS":
                raise ValueError("PNG has transparency")
            if kind == b"IDAT":
                idat = True
            if kind == b"IEND":
                if length or not idat or stream.read(1):
                    raise ValueError("Invalid PNG ending")
                return


def verify(folder, family):
    if family not in PORTRAIT:
        raise ValueError("Unknown device family")
    folder = pathlib.Path(folder)
    names = {f"{family}-{slug}.png" for slug in SLUGS}
    if {p.name for p in folder.iterdir()} != names:
        raise ValueError("Expected only the three exact exported screenshots")
    formats = set()
    for slug in SLUGS:
        item = folder / f"{family}-{slug}.png"
        if item.is_symlink() or not item.is_file() or item.stat().st_size > 8 * 1024 * 1024:
            raise ValueError("Unsafe or oversized screenshot")
        verify_opaque_rgb(item)
        geometry = GEOMETRY(item)
        formats.add(check_size(family, slug, geometry))
        print(f"LISTING_GEOMETRY {item.name} {geometry[0]}x{geometry[1]} opaque RGB")
    if len(formats) != 1:
        raise ValueError("Mixed display slots in one screenshot set")
    print("LISTING_GEOMETRY_PASSED (not content or submission approval)")


class Tests(unittest.TestCase):
    def test_supported_required_slots_and_orientations(self):
        for family, sizes in PORTRAIT.items():
            for w, h in sizes:
                self.assertEqual(check_size(family, "lesson-portrait", (w, h, 1)), (w, h))
                self.assertEqual(check_size(family, "lesson-landscape", (h, w, 1)), (w, h))

    def test_medium_phone_and_wrong_orientation_rejected(self):
        for family, slug, geometry in (
            ("iPhone", "lesson-portrait", (1206, 2622, 1)),
            ("iPhone", "lesson-landscape", (1320, 2868, 1)),
            ("iPad", "lesson-portrait", (2064, 2752, 8)),
            ("iPad", "review-portrait", (1668, 2388, 1)),
        ):
            with self.assertRaises(ValueError):
                check_size(family, slug, geometry)

    def test_rgb_alpha_transparency_and_crc(self):
        import tempfile
        def chunk(kind, data):
            return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
        def png(color, extra=b""):
            return (b"\x89PNG\r\n\x1a\n" +
                    chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, color, 0, 0, 0)) +
                    extra + chunk(b"IDAT", zlib.compress(b"\0\0\0\0")) + chunk(b"IEND", b""))
        with tempfile.TemporaryDirectory() as tmp:
            p = pathlib.Path(tmp) / "sample.png"
            p.write_bytes(png(2))
            verify_opaque_rgb(p)
            for bad in (png(6), png(2, chunk(b"tRNS", b"\0" * 6)), png(2)[:-1], png(2) + b"x"):
                p.write_bytes(bad)
                with self.assertRaises(ValueError):
                    verify_opaque_rgb(p)


if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        unittest.main(argv=[sys.argv[0]])
    elif len(sys.argv) == 3:
        try:
            verify(sys.argv[1], sys.argv[2])
        except (OSError, ValueError) as error:
            raise SystemExit(str(error))
    else:
        raise SystemExit("usage: verify-listing-screenshots.py folder iPhone|iPad or --self-test")
