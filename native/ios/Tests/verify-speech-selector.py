"""Check the actual linked app code for the DEBUG-only original-clip selector.

Xcode may place Debug code in <CFBundleExecutable>.debug.dylib while the
main executable is a small launcher. Release must not expose this selector.
The self-test uses synthetic byte fixtures, not a native build.
"""
import argparse
import pathlib
import plistlib
import tempfile

MARKER = b"--lf-ui-asr-original"
DIAGNOSTIC_MARKERS = (b"--lf-ui-diagnostics", b"org.linguaflow.candidate.diagnostics")


def verify(bundle: pathlib.Path, mode: str) -> pathlib.Path:
    plist = plistlib.loads((bundle / "Info.plist").read_bytes())
    name = plist["CFBundleExecutable"]
    if not isinstance(name, str) or not name or pathlib.Path(name).name != name or name in (".", ".."):
        raise ValueError("Invalid CFBundleExecutable")
    executable = bundle / name
    main = executable.read_bytes()
    if not main:
        raise ValueError("Empty executable")
    companion = bundle / (name + ".debug.dylib")
    if mode == "debug":
        # When the dylib exists, require the marker there, not in the stub.
        code = companion if companion.exists() else executable
        data = code.read_bytes() if code != executable else main
        if MARKER not in data:
            raise ValueError(f"Debug speech fixture selector missing in {code.name}")
        for marker in DIAGNOSTIC_MARKERS:
            if marker not in data:
                raise ValueError(f"Debug fixture diagnostic marker missing in {code.name}: {marker!r}")
        return code
    if mode != "release":
        raise ValueError("Unknown verification mode")
    if MARKER in main:
        raise ValueError("Debug-only launch selector leaked into Release executable")
    if any(marker in main for marker in DIAGNOSTIC_MARKERS):
        raise ValueError("Debug-only diagnostic marker leaked into Release executable")
    if companion.exists():
        if MARKER in companion.read_bytes():
            raise ValueError("Debug-only launch selector leaked into Release companion")
        if any(marker in companion.read_bytes() for marker in DIAGNOSTIC_MARKERS):
            raise ValueError("Debug-only diagnostic marker leaked into Release companion")
        raise ValueError("Unexpected Debug companion in Release bundle")
    return executable


def self_test() -> None:
    with tempfile.TemporaryDirectory() as root:
        bundle = pathlib.Path(root) / "Test.app"
        bundle.mkdir()
        (bundle / "Info.plist").write_bytes(plistlib.dumps({"CFBundleExecutable": "Test"}))
        exe = bundle / "Test"
        dylib = bundle / "Test.debug.dylib"

        def reject(mode, message):
            try:
                verify(bundle, mode)
            except (ValueError, FileNotFoundError) as error:
                assert message in str(error), str(error)
            else:
                raise AssertionError(f"Expected {mode} rejection: {message}")

        reject("debug", "Test")
        exe.write_bytes(b"stub")
        reject("debug", "selector missing in Test")
        exe.write_bytes(b"code:" + MARKER)
        reject("debug", "diagnostic marker missing in Test")
        exe.write_bytes(b"code:" + MARKER + b"\x00".join(DIAGNOSTIC_MARKERS))
        assert verify(bundle, "debug") == exe
        reject("release", "leaked into Release executable")
        # A marker left in the stub cannot satisfy a split Debug build.
        dylib.write_bytes(b"wrong code")
        reject("debug", "selector missing in Test.debug.dylib")
        exe.write_bytes(b"stub")
        dylib.write_bytes(b"code:" + MARKER)
        reject("debug", "diagnostic marker missing in Test.debug.dylib")
        dylib.write_bytes(b"code:" + MARKER + b"\x00".join(DIAGNOSTIC_MARKERS))
        assert verify(bundle, "debug") == dylib
        reject("release", "leaked into Release companion")
        for marker in DIAGNOSTIC_MARKERS:
            dylib.write_bytes(b"code:" + marker)
            reject("release", "diagnostic marker leaked into Release companion")
        dylib.write_bytes(b"wrong code")
        reject("release", "Unexpected Debug companion")
        dylib.unlink()
        for marker in DIAGNOSTIC_MARKERS:
            exe.write_bytes(b"code:" + marker)
            reject("release", "diagnostic marker leaked into Release executable")
        exe.write_bytes(b"release")
        assert verify(bundle, "release") == exe
        print("Speech and opt-in diagnostic selector layout cases passed (synthetic byte fixtures, not native build)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--self-test", action="store_true")
    mode.add_argument("--debug", type=pathlib.Path, metavar="APP")
    mode.add_argument("--release", type=pathlib.Path, metavar="APP")
    args = parser.parse_args()
    if args.self_test:
        self_test()
    else:
        kind = "debug" if args.debug else "release"
        path = verify(args.debug or args.release, kind)
        print(f"NATIVE_SPEECH_SELECTOR {kind} verified {path.name}")
