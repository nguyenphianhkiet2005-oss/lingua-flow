"""Generate original spoken test media with macOS built-in speech synthesis.
No download or copyrighted material. Caption files are authored, not ASR.
"""
import pathlib
import subprocess
import tempfile
import wave

out = pathlib.Path(__file__).resolve().parent / "GeneratedFixture"
out.mkdir(exist_ok=True)
sentences = [
    ("Do not disconnect the sensor before noon.", "Không ngắt kết nối cảm biến trước buổi trưa."),
    ("The cable is exactly two meters long.", "Sợi cáp dài đúng hai mét."),
]
rate = 22050
frames = []
timings = []
cursor = 0
with tempfile.TemporaryDirectory() as tmp:
    for i, (english, _) in enumerate(sentences):
        aiff = pathlib.Path(tmp) / f"{i}.aiff"
        wav = pathlib.Path(tmp) / f"{i}.wav"
        subprocess.run(["say", "-r", "150", "-o", str(aiff), english], check=True)
        subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@22050", "-c", "1", str(aiff), str(wav)], check=True)
        with wave.open(str(wav)) as audio:
            assert audio.getframerate() == rate and audio.getnchannels() == 1 and audio.getsampwidth() == 2
            count = audio.getnframes()
            assert count > rate, "Unexpected empty or short speech"
            timings.append((cursor / rate, (cursor + count) / rate))
            frames.append(audio.readframes(count))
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
print("ORIGINAL_SPEECH_FIXTURE", timings, "duration", cursor / rate)
