"""Disposable CI-only Files fixture host, distinct from LinguaFlow's own sandbox.

Build/install a minimal iOS Simulator app exposing only original test files.
Never run on a physical device or copy from a user's document library.
"""
import pathlib
import platform
import plistlib
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

BUNDLE = "org.linguaflow.cifixture"
NAME = "LinguaFlow Test Files"
SOURCES = {"original.wav": "LF-import-audio.wav",
           "en.srt": "LF-import-English.srt",
           "vi.srt": "LF-import-Vietnamese.srt"}
SWIFT = """import UIKit
@main
final class FixtureHost: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = UIViewController()
        window.rootViewController?.view.backgroundColor = .systemBackground
        self.window = window
        window.makeKeyAndVisible()
        return true
    }
}
"""

def info():
    return {"CFBundleIdentifier": BUNDLE, "CFBundleName": NAME,
            "CFBundleDisplayName": NAME, "CFBundleExecutable": "FixtureHost",
            "CFBundlePackageType": "APPL", "CFBundleVersion": "1",
            "CFBundleShortVersionString": "1.0", "MinimumOSVersion": "18.0",
            "CFBundleSupportedPlatforms": ["iPhoneSimulator"],
            "UIDeviceFamily": [1, 2], "UIFileSharingEnabled": True,
            "LSSupportsOpeningDocumentsInPlace": True}

def stage(container, fixture):
    container = pathlib.Path(container).resolve()
    docs = container / "Documents"
    if "CoreSimulator" not in container.parts or not docs.is_dir() or docs.is_symlink() or any(docs.iterdir()):
        raise ValueError("Refuse non-simulator or nonempty fixture host Documents")
    # Preflight all authored inputs before creating any provider document.
    # A missing/symlinked fixture must not leave a partially populated provider.
    inputs = {}
    for base, target in SOURCES.items():
        source = fixture / base
        if source.is_symlink() or not source.is_file():
            raise ValueError("Missing or unsafe generated fixture: " + base)
        inputs[target] = source.read_bytes()
    for target, data in inputs.items():
        with (docs / target).open("xb") as out:
            out.write(data)
    with (docs / "LF-import-oversized.srt").open("xb") as out:
        out.write(inputs["LF-import-English.srt"])
        out.write(b" " * 2_000_001)

def build(app):
    app.mkdir()
    (app / "Info.plist").write_bytes(plistlib.dumps(info()))
    with tempfile.TemporaryDirectory() as folder:
        source = pathlib.Path(folder) / "FixtureHost.swift"
        source.write_text(SWIFT)
        sdk = subprocess.check_output(["xcrun", "--sdk", "iphonesimulator", "--show-sdk-path"], text=True, timeout=45).strip()
        arch = platform.machine()
        if arch not in ("arm64", "x86_64"):
            raise ValueError("Unsupported simulator host architecture")
        subprocess.run(["xcrun", "--sdk", "iphonesimulator", "swiftc", "-parse-as-library",
                        "-sdk", sdk, "-target", arch + "-apple-ios18.0-simulator",
                        str(source), "-o", str(app / "FixtureHost")], check=True, timeout=300)

    print("NATIVE_FILES_FIXTURE_HOST_BUILT", flush=True)

def main(udid, prebuilt=None):
    import json
    devices = json.loads(subprocess.check_output(["xcrun", "simctl", "list", "devices", "booted", "-j"], text=True))["devices"]
    matches = [d for runtime, ds in devices.items() if "iOS" in runtime for d in ds
               if d.get("udid") == udid and d.get("state") == "Booted"]
    if len(matches) != 1:
        raise ValueError("Refuse anything other than selected booted iOS simulator")
    with tempfile.TemporaryDirectory() as temp:
        root = pathlib.Path(temp)
        app = pathlib.Path(prebuilt) if prebuilt is not None else root / "FixtureHost.app"
        if prebuilt is None:
            build(app)
        if plistlib.loads((app / "Info.plist").read_bytes()) != info() or not (app / "FixtureHost").is_file():
            raise ValueError("Expected exact simulator-only fixture host")
        subprocess.run(["xcrun", "simctl", "install", udid, str(app)], check=True, timeout=90)
        # Let UIKit register the ordinary Files provider; no direct import or app hook.
        subprocess.run(["xcrun", "simctl", "launch", udid, BUNDLE], check=True, timeout=90)
        subprocess.run(["xcrun", "simctl", "terminate", udid, BUNDLE], check=True, timeout=90)
        container = subprocess.check_output(["xcrun", "simctl", "get_app_container", udid, BUNDLE, "data"], text=True, timeout=45).strip()
        stage(container, pathlib.Path(__file__).resolve().parent / "GeneratedFixture")
        print("NATIVE_FILES_SEPARATE_ORIGINAL_PROVIDER_STAGED", flush=True)

class Contracts(unittest.TestCase):
    def test_provider_identity_and_scope(self):
        p = plistlib.loads(plistlib.dumps(info()))
        self.assertNotEqual(p["CFBundleIdentifier"], "org.linguaflow.candidate")
        self.assertEqual(p["CFBundleSupportedPlatforms"], ["iPhoneSimulator"])
        self.assertTrue(p["UIFileSharingEnabled"] and p["LSSupportsOpeningDocumentsInPlace"])
        self.assertEqual(p["UIDeviceFamily"], [1, 2])

    def test_unknown_device_never_installs(self):
        payload = '{"devices":{"com.apple.CoreSimulator.SimRuntime.iOS-26-0":[{"udid":"different","state":"Booted"}]}}'
        with patch("subprocess.check_output", return_value=payload) as query, patch("subprocess.run") as action:
            with self.assertRaises(ValueError):
                main("not-selected")
            query.assert_called_once()
            action.assert_not_called()

    def test_prebuild_compiles_without_simulator(self):
        with tempfile.TemporaryDirectory() as folder, patch("subprocess.check_output", return_value="/fake/sdk") as query, patch("subprocess.run") as execute, patch("platform.machine", return_value="arm64"):
            app = pathlib.Path(folder) / "FixtureHost.app"
            build(app)
            query.assert_called_once()
            args, options = execute.call_args
            self.assertEqual(args[0][:4], ["xcrun", "--sdk", "iphonesimulator", "swiftc"])
            self.assertIn("arm64-apple-ios18.0-simulator", args[0])
            self.assertEqual(options["timeout"], 300)
            self.assertEqual(plistlib.loads((app / "Info.plist").read_bytes()), info())

    def test_install_reuses_prebuilt_host(self):
        payload = '{"devices":{"com.apple.CoreSimulator.SimRuntime.iOS-26-0":[{"udid":"selected","state":"Booted"}]}}'
        with tempfile.TemporaryDirectory() as folder:
            app = pathlib.Path(folder) / "FixtureHost.app"
            app.mkdir()
            (app / "Info.plist").write_bytes(plistlib.dumps(info()))
            (app / "FixtureHost").touch()
            with patch("subprocess.check_output", side_effect=[payload, "/fake/container"]), patch("subprocess.run") as execute, patch(__name__ + ".build") as rebuild, patch(__name__ + ".stage") as stage_files:
                main("selected", app)
                rebuild.assert_not_called()
                self.assertEqual(execute.call_args_list[0].args[0], ["xcrun", "simctl", "install", "selected", str(app)])
                self.assertEqual(execute.call_count, 3)
                stage_files.assert_called_once()

    def test_bad_input_leaves_provider_empty(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            fixture = root / "fixture"
            fixture.mkdir()
            (fixture / "original.wav").write_bytes(b"fixture")
            docs = root / "CoreSimulator" / "host" / "Documents"
            docs.mkdir(parents=True)
            with self.assertRaises(ValueError):
                stage(docs.parent, fixture)
            self.assertFalse(list(docs.iterdir()))
            (fixture / "en.srt").symlink_to(fixture / "original.wav")
            (fixture / "vi.srt").write_bytes(b"fixture")
            with self.assertRaises(ValueError):
                stage(docs.parent, fixture)
            self.assertFalse(list(docs.iterdir()))

    def test_original_bytes_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as temp:
            root = pathlib.Path(temp)
            fixture = root / "fixture"
            fixture.mkdir()
            for src in SOURCES:
                (fixture / src).write_bytes(src.encode())
            docs = root / "CoreSimulator" / "host" / "Documents"
            docs.mkdir(parents=True)
            stage(docs.parent, fixture)
            for src, dest in SOURCES.items():
                self.assertEqual((docs / dest).read_bytes(), src.encode())
            self.assertGreater((docs / "LF-import-oversized.srt").stat().st_size, 2_000_000)
            before = {p.name: p.read_bytes() for p in docs.iterdir()}
            with self.assertRaises(ValueError):
                stage(docs.parent, fixture)
            self.assertEqual(before, {p.name: p.read_bytes() for p in docs.iterdir()})
            outside = root / "outside" / "Documents"
            outside.mkdir(parents=True)
            with self.assertRaises(ValueError):
                stage(outside.parent, fixture)
            self.assertFalse(list(outside.iterdir()))

if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        unittest.main(argv=[sys.argv[0]])
    elif len(sys.argv) == 3 and sys.argv[1] == "--build":
        build(pathlib.Path(sys.argv[2]))
    elif len(sys.argv) == 4 and sys.argv[1] == "--install":
        main(sys.argv[2], sys.argv[3])
    elif len(sys.argv) == 2:
        main(sys.argv[1])
    else:
        raise SystemExit("usage: prepare-files-fixture-host.py [simulator UUID | --build APP | --install UUID APP | --self-test]")
