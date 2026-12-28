#!/usr/bin/env python3
"""Compile the actual diagnostic helper in Release, and Debug on Apple hosts."""
import argparse
from pathlib import Path
import subprocess
import tempfile

parser = argparse.ArgumentParser()
parser.add_argument("--debug", action="store_true", help="Also check actual OSLog on macOS")
args = parser.parse_args()
source = Path(__file__).resolve().parents[1] / "LinguaFlow/Sources/LinguaFlowApp.swift"
text = source.read_text(encoding="utf-8")
start = text.index("private func nativeFixtureDiagnostic(")
end = text.index("\n// Bound the AVFoundation", start)
helper = text[start:end]
program = r"""
var evaluated = 0
func diagnosticMessage() -> String {
    evaluated += 1
    return "synthetic diagnostics contract"
}
nativeFixtureDiagnostic(diagnosticMessage())
print("evaluated=\(evaluated)")
"""
with tempfile.TemporaryDirectory() as folder:
    path = Path(folder) / "main.swift"
    path.write_text("import Foundation\n#if DEBUG\nimport OSLog\n#endif\n" + helper + program, encoding="utf-8")
    exe = Path(folder) / "diagnostic-contract"
    for debug in ([False, True] if args.debug else [False]):
        flags = ["-D", "DEBUG"] if debug else []
        subprocess.run(["swiftc", "-swift-version", "5", *flags, str(path), "-o", str(exe)], check=True)
        for opted_in in (False, True):
            argv = ["--lf-ui-diagnostics"] if opted_in else []
            result = subprocess.run([str(exe), *argv], check=True, capture_output=True, text=True)
            expected = int(debug and opted_in)
            assert result.stdout == f"evaluated={expected}\n", (debug, opted_in, result.stdout)
            if not debug:
                assert not result.stderr
            print(f"{'DEBUG' if debug else 'Release'} opt-in={opted_in}: evaluated={expected}")
