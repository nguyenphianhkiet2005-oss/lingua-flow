# LinguaFlow YouTube Caption Bridge (PoC)

This Manifest V3 proof of concept reads only caption text currently rendered by the YouTube player DOM (`.ytp-caption-segment`). It does not fetch YouTube caption endpoints, inspect network traffic, download video/audio, access cookies, or bypass player restrictions.

## Load locally

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked** and select this folder.
4. Open the supplied YouTube watch URL with captions enabled and open `/learn/<lessonId>` in another tab.
5. The bridge forwards visible caption changes to the open LinguaFlow lesson.

The extension requests only `storage` plus two narrow host patterns: YouTube watch pages and the local LinguaFlow Learn route. It is a development PoC, not a Chrome Web Store submission. Local-only processing still requires a privacy disclosure before publication.

## Known limitations

- If YouTube does not render captions, the extension receives nothing.
- Caption DOM class names and rendering behavior are controlled by YouTube and are not a stable public transcript API.
- The proof of concept does not read hidden captions, network responses, cookies, or audio/video bytes.
- The website bridge is opt-in by installing/loading this extension. Production hardening should add a per-install nonce and an explicit user connection control.
