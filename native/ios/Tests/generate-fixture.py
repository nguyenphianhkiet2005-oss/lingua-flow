"""Generate original spoken test media with macOS built-in speech synthesis.
No download or copyrighted material. Caption files are authored, not ASR.
"""
import argparse
import pathlib
import subprocess
import tempfile
import wave

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--engine", choices=("macos", "flite"), default="macos")
parser.add_argument("--output", type=pathlib.Path, default=pathlib.Path(__file__).resolve().parent / "GeneratedFixture")
args = parser.parse_args()
out = args.output
out.mkdir(parents=True, exist_ok=True)
sentences = [
    ("Do not disconnect the sensor before noon.", "Không ngắt kết nối cảm biến trước buổi trưa."),
    ("The cable is exactly two meters long. Before you connect the sensor, check both ends for damage, leave room beside the wall, and make sure the power is off.", "Sợi cáp dài đúng hai mét. Trước khi nối cảm biến, hãy kiểm tra xem hai đầu có hư hỏng không, chừa khoảng trống cạnh tường và bảo đảm nguồn điện đã tắt."),
]
rate = 22050
frames = []
timings = []
cursor = 0
def run_stage(label, command):
    print(f"ORIGINAL_SPEECH_FIXTURE start {label}", flush=True)
    try:
        subprocess.run(command, check=True, timeout=30)
    except subprocess.TimeoutExpired as exc:
        raise RuntimeError(f"Speech fixture stage {label} exceeded 30 seconds") from exc
    print(f"ORIGINAL_SPEECH_FIXTURE complete {label}", flush=True)


with tempfile.TemporaryDirectory() as tmp:
    for i, (english, _) in enumerate(sentences):
        aiff = pathlib.Path(tmp) / f"{i}.aiff"
        wav = pathlib.Path(tmp) / f"{i}.wav"
        if args.engine == "macos":
            run_stage(f"say-{i+1}", ["say", "-r", "150", "-o", str(aiff), english])
            run_stage(f"convert-{i+1}", ["afconvert", "-f", "WAVE", "-d", "LEI16@22050", "-c", "1", str(aiff), str(wav)])
        else:
            run_stage(f"flite-{i+1}", ["ffmpeg", "-v", "error", "-f", "lavfi", "-i",
                f"flite=text='{english}':voice=kal16", "-ar", str(rate), "-ac", "1",
                "-c:a", "pcm_s16le", "-y", str(wav)])
        with wave.open(str(wav)) as audio:
            assert audio.getframerate() == rate and audio.getnchannels() == 1 and audio.getsampwidth() == 2
            count = audio.getnframes()
            assert count > rate, "Unexpected empty or short speech"
            # The second authored utterance must really contain enough spoken
            # audio for slow XCUITest accessibility snapshots at normal speed.
            # Never lengthen the SRT independently of synthesized samples.
            if i == 1:
                assert count >= 6 * rate, "Second spoken cue is too short for normal-speed UI observation"
            timings.append((cursor / rate, (cursor + count) / rate))
            speech = audio.readframes(count)
            assert any(speech), "Unexpected silent speech"
            frames.append(speech)
            gap = rate // 2
            frames.append(bytes(gap * 2))
            cursor += count + gap
with wave.open(str(out / "original.wav"), "wb") as audio:
    audio.setnchannels(1)
    audio.setsampwidth(2)
    audio.setframerate(rate)
    audio.writeframes(b"".join(frames))

def stamp(seconds):
    n = round(seconds * 1000)
    return f"{n//3600000:02}:{n//60000%60:02}:{n//1000%60:02},{n%1000:03}"

for index, language in enumerate(("en", "vi")):
    (out / f"{language}.srt").write_text("\n\n".join(
        f"{i+1}\n{stamp(start)} --> {stamp(end)}\n{sentences[i][index]}"
        for i, (start, end) in enumerate(timings)
    ) + "\n", encoding="utf-8")
print("ORIGINAL_SPEECH_FIXTURE", args.engine, timings, "duration", cursor / rate, flush=True)
