"""Validate source assets and, optionally, an unsigned device build's bundle."""
import hashlib
import json
import pathlib
import plistlib
import re
import struct
import sys
import zlib

ios = pathlib.Path(__file__).resolve().parents[1]
resources = ios / "LinguaFlow" / "Resources"
icon_dir = resources / "Assets.xcassets" / "AppIcon.appiconset"
info = json.loads((icon_dir / "Contents.json").read_text())
assert info["images"] == [{"filename": "AppIcon-1024.png", "idiom": "universal", "platform": "ios", "size": "1024x1024"}]
png = (icon_dir / info["images"][0]["filename"]).read_bytes()
assert png[:8] == b"\x89PNG\r\n\x1a\n"
pos = 8
chunks = {}
while pos < len(png):
    length, name = struct.unpack(">I4s", png[pos:pos + 8])
    data = png[pos + 8:pos + 8 + length]
    checksum, = struct.unpack(">I", png[pos + 8 + length:pos + 12 + length])
    assert zlib.crc32(name + data) & 0xffffffff == checksum
    chunks.setdefault(name, []).append(data)
    pos += length + 12
assert pos == len(png) and chunks[b"IEND"] == [b""]
# RGB with no transparency, 8 bits, non-interlaced; all scanlines decode.
assert struct.unpack(">IIBBBBB", chunks[b"IHDR"][0]) == (1024, 1024, 8, 2, 0, 0, 0)
assert b"tRNS" not in chunks
raw = zlib.decompress(b"".join(chunks[b"IDAT"]))
assert len(raw) == 1024 * (1 + 1024 * 3)
assert all(raw[i] <= 4 for i in range(0, len(raw), 1 + 1024 * 3))
manifest = plistlib.loads((resources / "PrivacyInfo.xcprivacy").read_bytes())
assert manifest == {
    "NSPrivacyTracking": False,
    "NSPrivacyTrackingDomains": [],
    "NSPrivacyCollectedDataTypes": [],
    "NSPrivacyAccessedAPITypes": [],
}
pbx = (ios / "LinguaFlow.xcodeproj" / "project.pbxproj").read_text()
assert pbx.count("ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;") == 2
assert pbx.count("INFOPLIST_KEY_NSSpeechRecognitionUsageDescription =") == 2
assert "NSMicrophoneUsageDescription" not in pbx
assert pbx.count('SWIFT_ACTIVE_COMPILATION_CONDITIONS = "$(inherited) DEBUG";') == 1
assert re.search(r"A00000000000000000000070 = .*?name = Debug;.*?SWIFT_ACTIVE_COMPILATION_CONDITIONS", pbx)
assert not re.search(r"[^\n]*name = Release;[^\n]*SWIFT_ACTIVE_COMPILATION_CONDITIONS[^\n]*DEBUG", pbx)
for item in ("Assets.xcassets", "PrivacyInfo.xcprivacy"):
    ref = re.search(r"([A-F0-9]{24}) = \{isa = PBXFileReference;[^\n]*path = " + re.escape(item) + r";", pbx)
    assert ref, item
    build = re.search(r"([A-F0-9]{24}) = \{isa = PBXBuildFile; fileRef = " + ref[1] + r";", pbx)
    assert build and build[1] in re.search(r"A00000000000000000000032 = .*?files = \((.*?)\);", pbx)[1], item
starter = {
    "builtin-least-privilege-v1.mp4": "977568443427e124f2d20ce385f5f44f465e4d79d52dd83eb73f6d77f09c2805",
    "builtin-least-privilege-v1-en.srt": "b2d549587ac8ce4eec973eb6ee6e91a3ab06b689a3e3e4fc8cd8e245f817d8f4",
    "builtin-least-privilege-v1-vi.srt": "f33443b352669cb3ae54bf5f8c217f83ed3bde264908fd54ce176d5bd3accae4",
}
for item, digest in starter.items():
    data = (resources / item).read_bytes()
    assert data
    if digest:
        assert hashlib.sha256(data).hexdigest() == digest
    ref = re.search(r'([A-F0-9]{24}) = \{isa = PBXFileReference;[^\n]*path = "' + re.escape(item) + r'";', pbx)
    assert ref, item
    build = re.search(r"([A-F0-9]{24}) = \{isa = PBXBuildFile; fileRef = " + ref[1] + r";", pbx)
    assert build and build[1] in re.search(r"A00000000000000000000032 = .*?files = \((.*?)\);", pbx)[1], item
print("NATIVE_RELEASE_RESOURCES source icon 1024 RGB / manifest / app resource references / original starter")
if len(sys.argv) == 2:
    bundle = pathlib.Path(sys.argv[1])
    assert (bundle / "Assets.car").stat().st_size > 0
    for item in starter:
        assert (bundle / item).read_bytes() == (resources / item).read_bytes(), item
    assert plistlib.loads((bundle / "PrivacyInfo.xcprivacy").read_bytes()) == manifest
    plist = plistlib.loads((bundle / "Info.plist").read_bytes())
    assert plist["CFBundleIdentifier"] == "org.linguaflow.candidate"
    executable = (bundle / plist["CFBundleExecutable"]).read_bytes()
    assert b"--lf-ui-asr-original" not in executable, "Debug-only launch selector leaked into Release"
    assert plist["CFBundleSupportedPlatforms"] == ["iPhoneOS"]
    assert set(plist["UIDeviceFamily"]) == {1, 2}
    assert plist.get("CFBundleIcons"), "Compiled application icon missing"
    assert plist.get("NSSpeechRecognitionUsageDescription"), "Speech purpose string missing"
    assert "NSMicrophoneUsageDescription" not in plist, "Local file ASR must not request microphone permission"
    assert not plist.get("UIFileSharingEnabled") and not plist.get("LSSupportsOpeningDocumentsInPlace"), "Debug-only Files fixture exposure leaked into Release"
    print("NATIVE_RELEASE_BUNDLE unsigned universal device build contains compiled assets and privacy manifest")
elif len(sys.argv) != 1:
    raise SystemExit("usage: verify-release-resources.py [Release-iphoneos/LinguaFlow.app]")
