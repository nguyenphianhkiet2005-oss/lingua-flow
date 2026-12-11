# LinguaFlow YouTube Caption Bridge

Manifest V3 extension MVP for the narrow, user-visible caption path. It reads only caption text rendered by the YouTube player DOM and keeps the learning panel on the YouTube page. It does not fetch hidden caption tracks, inspect network traffic, use cookies, download media, or bypass DRM/access controls.

## Load locally on Chrome/Edge

After installing dependencies, build the extension-owned runtime once:

```bash
npm run build:extension
```

The generated `browser-extension/translation-runtime.js` is intentionally ignored by Git. It is reproduced from the pinned `@huggingface/transformers` dependency and must not be committed as a generated third-party bundle.

1. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge).
2. Enable **Developer mode**.
3. Choose **Load unpacked** and select this `browser-extension` folder.
4. Open YouTube, enable its visible captions, and play an appropriately authorized video.
5. In the popup, choose **Install local translation pack** if you want Vietnamese translation. The model is downloaded only after this explicit action and is cached by the extension; the website does not need to be open.
6. Choose **Open learning panel**. This keeps the current YouTube tab active and mounts the panel beside the native player. Use **Open LinguaFlow website** only when you want the full website workspace.

The popup can enable/disable the bridge and choose Original, Translated, Bilingual, or Off. The injected YouTube learning panel uses a Shadow DOM, stores only the latest cue/status in `chrome.storage.local`, supports timestamp seeking and duplicate-safe active-cue highlighting, and is removed when disabled. The website accepts messages only from the same origin, after a connection handshake, and only for the matching YouTube video ID.

The panel owns the local OptimaMT translation path through an MV3 offscreen document and bundled Transformers.js/ONNX WASM runtime. No caption text is sent to an external inference service and no model downloads automatically. The website bridge remains optional for saving/synchronizing learning data.

## Supported behavior

- visible caption updates with duplicate suppression;
- playback timestamp and `playing`/`paused`/`seeking`/`ended`/video-change events;
- caption availability status;
- local English → Vietnamese translation through the extension-owned OptimaMT runtime after explicit pack installation;
- no-caption state without fabricated transcript data;
- isolated learning panel with live transcript, sentence selection, timestamp seeking, subtitle modes, and honest capability states;
- narrow host matches for YouTube watch pages and local LinguaFlow Learn pages.

## Important limits

- The YouTube caption DOM and player behavior are not a stable public transcript API.
- A video without captions, a browser codec failure, a private/restricted video, or a changed player can produce no cue.
- The extension has not been published to the Chrome Web Store. A production release needs permission, privacy, terms, and legal review.
- The bridge is not a Netflix integration and does not create authorization to copy or redistribute platform content.
