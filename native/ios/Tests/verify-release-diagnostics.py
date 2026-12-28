#!/usr/bin/env python3
"""Compile the exact diagnostic helper with DEBUG undefined and prove lazy no-op."""
from pathlib import Path
import subprocess
import tempfile

source = Path(__file__).resolve().parents[1] / "LinguaFlow/Sources/LinguaFlowApp.swift"
text = source.read_text(encoding="utf-8")
start = text.index("private func nativeFixtureDiagnostic(")
end = text.index("\n// Bound the AVFoundation", start)
helper = text[start:end]
with tempfile.TemporaryDirectory() as folder:
    path = Path(folder) / "main.swift"
    path.write_text(helper + """
func forbiddenMessage() -> String { fatalError("Release evaluated diagnostic content") }
nativeFixtureDiagnostic(forbiddenMessage())
print("Release diagnostic call is lazy and silent")
""", encoding="utf-8")
    exe = Path(folder) / "diagnostic-contract"
    subprocess.run(["swiftc", "-swift-version", "5", str(path), "-o", str(exe)], check=True)
    result = subprocess.run([str(exe)], check=True, capture_output=True, text=True)
    assert result.stdout == "Release diagnostic call is lazy and silent\n"
    assert not result.stderr
    print(result.stdout.strip())
