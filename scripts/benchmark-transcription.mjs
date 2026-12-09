import { pipeline } from "@huggingface/transformers";
import wavefile from "wavefile";

const model = "Xenova/whisper-tiny";
const coldStart = performance.now();
const transcriber = await pipeline("automatic-speech-recognition", model, { dtype: "q8" });
const initializedMs = Math.round(performance.now() - coldStart);
const buffer = Buffer.from(await fetch("https://huggingface.co/datasets/Xenova/transformers.js-docs/resolve/main/jfk.wav").then((response) => response.arrayBuffer()));
const wav = new wavefile.WaveFile(buffer);
wav.toBitDepth("32f");
wav.toSampleRate(16000);
let audio = wav.getSamples();
if (Array.isArray(audio)) {
  if (audio.length > 1) {
    const scale = Math.sqrt(2);
    for (let index = 0; index < audio[0].length; index += 1) audio[0][index] = scale * (audio[0][index] + audio[1][index]) / 2;
  }
  audio = audio[0];
}
const inferenceStart = performance.now();
const output = await transcriber(audio, { return_timestamps: true, language: "english", task: "transcribe" });
console.log(JSON.stringify({ model, dtype: "q8", initializedMs, inferenceMs: Math.round(performance.now() - inferenceStart), output }, null, 2));
