# Browser Extension Feasibility — YouTube Caption Bridge

Updated: 2026-12-09

## Decision

LinguaFlow can legitimately receive **caption text that the user can already see rendered by the YouTube player**. It cannot treat a Chrome extension as permission to fetch hidden caption tracks, call undocumented transcript endpoints, extract audio/video, or bypass an unavailable-caption/player restriction.

The proof of concept lives in [`browser-extension/`](../browser-extension/). It is separate from the website and uses Manifest V3 static content scripts.

## Manifest V3 design

- `youtube-content.js` runs only on `https://www.youtube.com/watch*`.
- `linguaflow-bridge.js` runs only on `http://localhost:3000/learn*` during local development.
- `caption-parser.js` reads only `.ytp-caption-segment` elements currently rendered in the page DOM.
- `background.js` relays caption messages between the YouTube tab and an open LinguaFlow tab and stores only the latest local cue in `chrome.storage.local`.
- `popup.html` shows the latest captured cue and opens LinguaFlow.
- Requested API permission: `storage` only. No `cookies`, `webRequest`, `downloads`, `tabs`, `scripting`, or `<all_urls>` permission is used.

Chrome content scripts run in an isolated extension context and communicate with the service worker through message passing. Static content scripts can be limited by match patterns; programmatic injection would require `scripting` plus host permission or a user-triggered `activeTab` grant. The PoC uses static scripts to keep access narrow.

## Data path

```text
Visible .ytp-caption-segment
  → YouTube content script
  → MV3 service worker
  → LinguaFlow bridge content script
  → window.postMessage (same localhost origin)
  → MediaImportPanel
  → SubtitleCue
  → existing selected-sentence Language Engine / Translation Engine
```

The PoC sends text, video ID, observation time, and the visible player `currentTime`. It does not send media bytes or make an external inference request.

## Test result for VcjEJScs-Rg

The supplied page was opened directly in the browser. Observed state:

- Video title loaded.
- Player reported `Your browser can't play this video` because this environment rejected the AV1 stream codec.
- Caption control reported `Subtitles/closed captions unavailable`.
- `.ytp-caption-segment` count was `0`.

Therefore no real caption could be forwarded for this particular video. The correct PoC behavior is no cue, not a fabricated transcript. The website's existing user-provided SRT/VTT import remains the fallback.

The parser itself is covered by [`tests/extension-caption.test.ts`](../tests/extension-caption.test.ts) with a DOM-shaped fixture containing multiple visible caption segments.

## Policy and security limits

Chrome Web Store policy requires the narrowest permissions, clear disclosure of data handling, and a privacy policy even when data is processed only locally. The extension should therefore disclose that it reads visible caption text and retains the latest cue locally.

YouTube Terms restrict automated access, copying, downloading, circumvention, and use of content beyond what the service authorizes. This PoC deliberately does not inspect network traffic, use cookies, call undocumented APIs, or download audio/video. A production release should be reviewed by legal/product owners and should keep the explicit visible-caption-only boundary.

## Options if captions are unavailable

1. User imports SRT/VTT supplied by the rights holder or user.
2. User processes a local video/audio file with LinguaFlow's approved local Whisper pipeline.
3. A future authorized YouTube/API integration is evaluated separately; it must not be inferred from the IFrame Player API.

References:

- https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts
- https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions
- https://developer.chrome.com/docs/extensions/develop/concepts/activeTab
- https://developer.chrome.com/docs/webstore/program-policies/policies
- https://ca.youtube.com/t/terms
