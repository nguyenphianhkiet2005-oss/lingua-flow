"""Regression for native speech fixture failures; no Xcode or network needed.

Run: python3 native/ios/Tests/test-generate-fixture.py
Optional actual synthesis: LINGUAFLOW_TEST_FLITE=1 python3 native/ios/Tests/test-generate-fixture.py
"""
import os
import pathlib
import runpy
import subprocess
import sys
import tempfile
import unittest
import wave
from unittest import mock

SCRIPT = pathlib.Path(__file__).with_name("generate-fixture.py")


class FixtureTests(unittest.TestCase):
    def test_timeout_fails_before_outputs(self):
        for engine, stage in (("macos", "say-1"), ("flite", "flite-1")):
            with self.subTest(engine=engine), tempfile.TemporaryDirectory() as tmp:
                output = pathlib.Path(tmp) / "out"
                with mock.patch.object(sys, "argv", [str(SCRIPT), "--engine", engine, "--output", str(output)]):
                    with mock.patch.object(subprocess, "run", side_effect=subprocess.TimeoutExpired(engine, 30)) as run:
                        with self.assertRaisesRegex(RuntimeError, stage + " exceeded 30 seconds"):
                            runpy.run_path(str(SCRIPT), run_name="__main__")
                        self.assertEqual(run.call_args.kwargs, {"check": True, "timeout": 30})
                self.assertEqual(list(output.iterdir()), [])

    def test_nonzero_conversion_does_not_publish(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = pathlib.Path(tmp) / "out"
            result = subprocess.CompletedProcess(["say"], 0)
            with mock.patch.object(sys, "argv", [str(SCRIPT), "--output", str(output)]):
                with mock.patch.object(subprocess, "run", side_effect=[result, subprocess.CalledProcessError(7, "afconvert")]) as run:
                    with self.assertRaises(subprocess.CalledProcessError):
                        runpy.run_path(str(SCRIPT), run_name="__main__")
                    self.assertEqual(run.call_args.args[0][0], "afconvert")
                    self.assertEqual(run.call_args.kwargs, {"check": True, "timeout": 30})
            self.assertEqual(list(output.iterdir()), [])

    @unittest.skipUnless(os.environ.get("LINGUAFLOW_TEST_FLITE") == "1", "optional real FFmpeg/Flite synthesis")
    def test_real_flite_bilingual_timing(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = pathlib.Path(tmp)
            subprocess.run([sys.executable, str(SCRIPT), "--engine", "flite", "--output", tmp], check=True, timeout=70)
            en = (output / "en.srt").read_text(encoding="utf-8").strip().split("\n\n")
            vi = (output / "vi.srt").read_text(encoding="utf-8").strip().split("\n\n")
            self.assertEqual(len(en), 2)
            self.assertEqual(len(vi), 2)
            def seconds(stamp):
                hh, mm, ss = stamp.replace(",", ".").split(":")
                return int(hh)*3600 + int(mm)*60 + float(ss)
            previous_end = None
            with wave.open(str(output / "original.wav")) as audio:
                self.assertEqual((audio.getframerate(), audio.getnchannels(), audio.getsampwidth()), (22050, 1, 2))
                duration = audio.getnframes() / audio.getframerate()
                for index, (eng, vie) in enumerate(zip(en, vi)):
                    self.assertEqual(eng.splitlines()[:2], vie.splitlines()[:2])
                    self.assertNotEqual(eng.splitlines()[2], vie.splitlines()[2])
                    start, end = map(seconds, eng.splitlines()[1].split(" --> "))
                    self.assertGreater(end-start, 1)
                    if index == 1:
                        self.assertGreaterEqual(end-start, 6)
                        self.assertIn("make sure the power is off", eng)
                        self.assertIn("nguồn điện đã tắt", vie)
                    self.assertLess(end, duration)
                    if previous_end is not None:
                        self.assertAlmostEqual(start-previous_end, 0.5, delta=0.002)
                    audio.setpos(round(start*22050))
                    self.assertTrue(any(audio.readframes(round((end-start)*22050))))
                    previous_end = end
                self.assertAlmostEqual(duration-previous_end, 0.5, delta=0.002)


if __name__ == "__main__":
    unittest.main()
