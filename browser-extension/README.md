# LinguaFlow YouTube Caption Bridge

Manifest V3 extension MVP for the narrow, user-visible caption path. It reads only caption text rendered by the YouTube player DOM and forwards it to an open local LinguaFlow lesson. It does not fetch hidden caption tracks, inspect network traffic, use cookies, download media, or bypass DRM/access controls.

## Load locally on Chrome/Edge

1. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge).
2. Enable **Developer mode**.
3. Choose **Load unpacked** and select this `browser-extension` folder.
4. Open YouTube and a LinguaFlow lesson at `http://localhost:3000/learn/<lessonId>` in separate tabs.
5. Enable captions in the YouTube player and play the video. Open the extension popup to confirm **Visible captions available**.
6. Return to the LinguaFlow lesson. The workspace should show the bridge status, receive the current cue, select it, and expose the existing local Translation/Vocabulary/Grammar/Structure/Expression/Practice tools.

The popup can enable/disable the bridge. The service worker stores only the latest cue/status in `chrome.storage.local`. The website accepts messages only from the same origin, after a connection handshake, and only for the matching YouTube video ID.

## Supported behavior

- visible caption updates with duplicate suppression;
- playback timestamp and `playing`/`paused`/`seeking`/`ended`/video-change events;
- caption availability status;
- local English → Vietnamese translation through the existing LinguaFlow Language Engine after a language pack is installed;
- no-caption state without fabricated transcript data;
- narrow host matches for YouTube watch pages and local LinguaFlow Learn pages.

## Important limits

- The YouTube caption DOM and player behavior are not a stable public transcript API.
- A video without captions, a browser codec failure, a private/restricted video, or a changed player can produce no cue.
- The extension has not been published to the Chrome Web Store. A production release needs permission, privacy, terms, and legal review.
- The bridge is not a Netflix integration and does not create authorization to copy or redistribute platform content.
