# Local speech recognition comparison — 2026-12-18

[Actual CPU run](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50315321944), executed with the installed Transformers.js pipeline and q8 models, not a paid inference endpoint. Script: `node --experimental-strip-types scripts/benchmark-asr-quality.mjs` (requires ffmpeg, espeak and network for model files and the public publisher sample).

## Inputs

Five original eSpeak sentences (clearly synthetic), plus 7.333 seconds of actual publisher-hosted speech from the [NASA Goddard Moon video](https://science.nasa.gov/svs/how-nasa-unlocks-the-moons-mysteries/) at 1.3 s, aligned to three consecutive official caption cues. Audio is decoded mono at 16 kHz; source files are temporary. No YouTube media was downloaded. The NASA sample is one clean narrator, not evidence about all voices, accents or videos.

| Speech reference | Tiny multilingual | Tiny.en | Base.en |
|---|---|---|---|
| The telescope uses a mirror. | Okay, let's go. You see my mirror. | The Taliescope use in the mirror. | The telly scope used in a mirror. |
| The train leaves at seven fifteen, not seven fifty. | 15. | The train leave at 750. | Not mainly at 7.15, not 7.50 |
| The server does not store passwords. | But that's not a problem. | The server does not surpass words. | The server does not store passwords. |
| The package weighs two point five kilograms. | package weighs 2.5 kilograms. | The package weighs 2.5 kilograms. | The package weighs 2.5 kg. |
| The firewall blocks unauthorized network traffic. | I will be looking for more graphic. | The firewall locks are authorized network traffic. | The firewall locks a authorized network traffic. |


For the actual NASA speech all three models matched the 19-word normalized reference (capitalization differs). The exact output/reference and segment timestamps are in the run log. Tiny multilingual: 28 word edits / 52 reference words (53.8%); tiny.en and base.en each 15/52 (28.8%). Word edits use a simple normalized Levenshtein count; selected numeric forms are normalized and other formats (e.g. 7.15 vs seven fifteen, kg vs kilograms) are not equivalent in this metric. It is not a measured population accuracy or a translation metric.

## Decision

Offer the English-only tiny model for English local media, with download consent and the existing multilingual model still selectable. Tiny.en improved these controlled examples versus multilingual tiny and has similar download size; base.en did not improve aggregate edits and is larger. Neither reliably transcribed the telescope/train/firewall; the English-only models even lost the intended unauthorized distinction. The workflow therefore stages a reviewable, editable draft and only commits learner-accepted timed cues; it labels those as locally generated, independently unverified. No new verified language pair or ASR language claims. The existing speaking tool uses its original multilingual model. [Model license and files](https://huggingface.co/Xenova/whisper-tiny.en) (Apache-2.0).
