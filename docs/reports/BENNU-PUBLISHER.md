# NASA Bennu publisher lessons — live verification, 2026-12-21

## Publisher and rights boundary

[NASA Scientific Visualization Studio 13207](https://science.nasa.gov/svs/osiris-rex-social-media-interviews/) lists two separate interviews with Amy Simon (NASA/GSFC, OVIRS deputy instrument scientist) together with their YouTube links, VTT/SRT downloads and WebM downloads. The selected entries do not credit separate third-party music or audio. [NASA Images and Media Usage Guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) permit educational/informational use of NASA material subject to third-party, attribution, identity/logo and non-endorsement limitations. Use only the specific linked publisher-hosted files, attribute NASA/GSFC, no rehosting, no inferred permission for other interviews/third-party media, no claim of copyright clearance beyond this purpose. Never scrape/download from YouTube or fetch arbitrary user URLs.

| YouTube | Publisher caption stem (VTT/SRT) | WebM |
|---|---|---|
| [EI9vWvtl9lA](https://youtu.be/EI9vWvtl9lA) | amy_first_sight-en_US | 13207_Amy_Simon_First_Sights.webm |
| [HOWy7EY4sHs](https://youtu.be/HOWy7EY4sHs) | amy_two_spectrometers-en_US | 13207_Amy_Simon_Spectrometers.webm |

Official asset base: https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a013200/a013207/ . IDs map independently even though the article URL is shared.

## Evidence

- [Initial CI 50924934123](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50924934123): first video 6 timed cues, second 502. Do not count as success. [Diagnostic CI 50925341476](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50925341476): both VTT 200, second SRT 200, first SRT timed out. Both actual videos played. The older official SRT uses timestamps such as `0:00:00.000` (one-digit hour), which the existing publisher precheck rejected despite parser support. Accept actual timing format while retaining signature and bounds checks.
- [Final candidate CI 50925941124](https://github.com/nguyenphianhkiet2005-oss/lingua-flow/actions/runs/50925941124), commit `1abda92ef4ed82a14ba622e4446019d98a3abbe2`: 140/140 Node, lint, Next typegen/typecheck, build, diff check, three Chromium scripts. Live SRT fallback for spectrometers produced **16 identical timing/text cues** compared to live VTT; VTT failure deliberately simulated, SRT real. No new provider requests.
- Paste exact YouTube ID in learner UI, captions live, NASA player explicit switch with YouTube deliberately blocked, actual WebM playback, selected cue seeks, bounded listening replay, correct caption-text response matches dictation, source attribution, switch back, reload/reopen and local cache. Actual media, not mocked. Test browser submits reference text (not evidence of human listening ability).
- First sight: 6 cues, 27.2s actual media, mobile 390px dark, cue 3 10.260–15.640s, playback paused 15.789738s. Spectrometers: 16 cues, 62.866s actual media, desktop 1280px light, cue 3 11.060–15.360s, paused 15.521683s. Reduced motion, no horizontal overflow. Original NASA Moon 82 cues / 226.824s playback regression plus original other 41/42 caption sources and shared playlist fixture regression passed.
- No new translation accuracy claim: the real interview cues often split sentences; e.g. spectrometers cue 3 is a phrase crossing caption boundaries, not a complete sentence. Next evaluate actual joined-context EN–VI outputs with independent references, retain user correction and distinguish source-only/wrong from pass. No new model/paid API; general YouTube playback/transcription and arbitrary playlist support remain unverified. No claim all NASA assets are licensed.

