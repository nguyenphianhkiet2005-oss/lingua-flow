# Browser Extension Feasibility — YouTube/Netflix captions

Updated: 2026-12-09
Decision status: **feasible only with a user-visible/authorized caption boundary; not a general transcript extractor**

## Executive conclusion

The core product is technically feasible at $0 when it is built around:

1. user-owned local media and user-provided SRT/VTT;
2. an optional MV3 extension that reads only caption text already rendered visibly in the active player page;
3. local-first translation/analysis after the text reaches LinguaFlow; and
4. creator partnerships or an authorized API path for reliable catalog-scale captions.

It is **not** safe to promise “works on every YouTube/Netflix video”. A browser extension does not create permission to fetch hidden tracks, inspect undocumented endpoints, defeat DRM, download media, or bypass a platform's unavailable-caption state.

The smallest useful product boundary is therefore **Website + optional Extension + Local Media**, with the extension treated as an acquisition adapter, not as the source of truth.

## Evidence from the real POC

The supplied video was opened directly in the browser:

`https://www.youtube.com/watch?v=VcjEJScs-Rg`

Observed in this environment:

- title loaded;
- player reported `Your browser can't play this video` and the console reported `html5.missingapi::nocodecs` for an AV1 stream;
- the player exposed `Subtitles/closed captions unavailable`;
- visible `.ytp-caption-segment` count was `0`.

This proves only that **this browser/player session exposed no usable caption**. It does not prove that the creator has no captions in every browser, region, account state, or future player version. The POC correctly forwarded no cue and did not fabricate one.

The PoC source is isolated under [`browser-extension/`](../browser-extension/). It is tested by [`tests/extension-caption.test.ts`](../tests/extension-caption.test.ts), but it has not been submitted to or installed from the Chrome Web Store.

## What the PoC actually does

```text
visible .ytp-caption-segment
  -> YouTube content script
  -> MV3 service worker
  -> local LinguaFlow bridge content script
  -> window.postMessage on localhost
  -> MediaImportPanel / selected sentence / local language engine
```

- Manifest V3 static content scripts are restricted to YouTube watch pages and the local Learn route.
- The only requested API permission is `storage`.
- No `cookies`, `webRequest`, `downloads`, `tabs`, `scripting`, `<all_urls>`, network interception, hidden caption endpoint, audio extraction, or video download is used.
- The service worker stores only the latest local cue.
- The website verifies the message marker, source, origin, and video ID before accepting it.

This is a legitimate proof of the **visible-caption handoff**. It is not proof of hidden-track acquisition. On the supplied video, no live handoff could occur because no visible caption was available.

## Competitor and open-source findings

### Language Reactor

The official help site publicly describes a browser extension adding language-learning tools to Netflix and YouTube, including subtitle-oriented workflows. The public product behavior is verifiable; its exact DOM selectors, caption acquisition path, permissions, server/local split, and internal legal arrangements are proprietary or not disclosed in the sources reviewed. Do not infer those internals from the existence of the feature.

### Immersive Translate

Its public documentation describes YouTube bilingual subtitle mode and says subtitle translation depends on captions being available/enabled. It also documents subtitle-file translation/export and reports local-translation features for selected plans/browsers. This supports the same product boundary: a subtitle must exist or be supplied; the extension cannot manufacture authorized captions merely from an iframe.

### Migaku

Migaku publicly advertises browser-extension support for Netflix, YouTube, Disney+, Rakuten Viki and Animelon, with subtitle/audio learning controls. The product is paid for some plans. Its public pages do not establish that it has a universally available, authorized caption API or that its implementation can be reused by LinguaFlow.

### Open-source projects

The following repositories are useful architecture evidence, not legal authorization:

- [`sinminseok/subtwin`](https://github.com/sinminseok/subtwin) documents an MV3 extension that uses site subtitle lines, YouTube auto-translation where available, and local/browser translation fallbacks; its README distinguishes Netflix's lack of auto-translation.
- [`DualOrb/DualSubs`](https://github.com/DualOrb/DualSubs) documents dual subtitles, per-language packs, and offline Bergamot WASM translation; the repository is marked MIT, but each dependency and model license still needs separate review.
- [`amngy/glossa`](https://github.com/amngy/glossa) documents an early open-source extension that works on YouTube/HTML5 video, supports local/self-hosted services, and is AGPL-3.0. AGPL obligations make direct code reuse unsuitable without a separate license review.
- Other public projects such as `double-subtitles`, `bilingualtube`, `subtitle-overlay`, and `llplayer` demonstrate content-script/player-overlay, WebVTT/SRT parsing, local translation, or local Whisper patterns. Their code, licenses, model terms, and platform-specific behavior must be reviewed independently before reuse.

Common engineering pattern: a content script observes the player UI or platform-owned caption surface, normalizes cues, synchronizes to `video.currentTime`, and sends only the selected text to a local/background analysis path. Common failure modes: DOM changes, missing captions, auto-caption quality, codec/DRM restrictions, stale async translations, and platform policy risk.

## Official platform and store constraints

### YouTube

The [YouTube Terms of Service](https://ca.youtube.com/t/terms) allow displaying videos through the embeddable player, but restrict unauthorized downloading/reproduction/alteration, circumvention of controls, and automated access such as scraping. The [IFrame Player API](https://developers.google.com/youtube/iframe_api_reference) controls an embed; it does not grant transcript access.

The official [Captions API guide](https://developers.google.com/youtube/data/guides/implementation/captions) and [`captions.download` reference](https://developers.google.com/youtube/v3/docs/captions/download) distinguish metadata listing from downloading caption content. Downloading requires OAuth and edit-level access to the video/content owner; it is not a public “any YouTube URL transcript” API. The [YouTube API policies](https://developers.google.com/youtube/terms/developer-policies) also restrict downloading, caching, or storing copies of audiovisual content without the required authorization.

Therefore:

- **Embedding**: supported through the official player.
- **Visible caption reading**: technically observable in a user page, but must remain narrowly scoped and undergo legal/store review.
- **Official caption download**: possible only for authorized owner/editor flows.
- **Hidden-track scraping/network interception**: not part of this project and should not be implemented.
- **Audio/video extraction**: prohibited by this project scope and not needed for the extension.

### Netflix

The [Netflix Terms of Use](https://help.netflix.com/legal/termsofuse) state that Netflix content is for personal, non-commercial use and that availability/features vary with licensing and technical constraints. A dual-subtitle extension may modify a user's viewing presentation, but that fact alone is not a license to copy, redistribute, extract, or persist Netflix content/subtitles. Netflix also uses DRM and proprietary player surfaces; any production integration requires legal review and should avoid capture/download paths.

### Chrome Web Store

The [Chrome Web Store Program Policies](https://developer.chrome.com/docs/webstore/program-policies/policies) require the narrowest necessary permissions, accurate privacy disclosure, and a privacy policy when user data is handled. The Limited Use rules restrict collection, use, and transfer to the disclosed single purpose; browsing activity and page content are user data. A store submission would need an explicit disclosure that the extension reads visible caption text, why it does so, where it is processed, retention/deletion behavior, and that no media bytes are collected.

### Licenses

Content permissions are separate from software/model permissions. [Creative Commons](https://creativecommons.org/share-your-work/cclicenses/) terms differ (BY attribution, NC non-commercial, ND no derivatives, SA share-alike, CC0); “publicly visible” is not the same as “freely redistributable”. [OSI-approved licenses](https://opensource.org/licenses) still require reviewing each repository and dependency. Model weights, tokenizer, runtime, and generated outputs can have separate terms.

## Architecture options

| Option | Technical reach | Cost | Main risk | Recommendation |
|---|---|---:|---|---|
| A. Website only | Excellent for local files/SRT/VTT; weak for third-party captions | Low | Cannot reliably observe another site's player/captions | Keep as baseline |
| B. Extension only | Best context on supported sites; fragile to DOM/player changes | Low–medium | Store privacy review, permissions, platform terms, no captions | Not sufficient alone |
| C. Website + extension | Combines local library with narrow visible-caption bridge | Low | Still cannot solve missing/unauthorized captions | **Best $0 experimental path** |
| D. Local media + local AI | Strongest privacy/control; supports generated subtitles for user-owned media | Model download/device cost | Browser RAM/latency/accuracy and codec support | **Core reliable path** |
| E. Creator/licensed content | Reliable captions and clearer rights | Partnership/business cost | Requires contracts/content operations | Best growth path after validation |
| F. Official authorized API | Strongest compliance for owner-controlled content | OAuth/quota/engineering cost | Not a general public transcript API | Add only for authorized creators |

## Recommendation

1. Do not pause the product indefinitely waiting for universal YouTube transcript acquisition; that is a platform/rights boundary, not only an engineering bug.
2. Position LinguaFlow around local-first learning and user-provided/authorized captions. Keep the current local SRT/VTT and local Whisper paths as the dependable path.
3. Keep the MV3 extension optional and visible-caption-only. Its first release should target a small supported matrix and clearly say “requires captions currently visible in the player”.
4. Do not publish the extension until privacy disclosure, permission review, and legal review cover YouTube/Netflix behavior. No broad host permissions, scraper, network interception, media download, or hidden track endpoint.
5. Validate demand with creator-owned videos and explicit caption exports/partnerships. Evaluate F only for those authorized creators.
6. Stop mass-building additional learning features until the supported caption matrix is measured against real videos and browser/codec combinations.

## Remaining blockers that code cannot solve

- A video may expose no captions, or captions may be unavailable in the current account/region/player/browser.
- AV1/DRM/codec availability can prevent playback before LinguaFlow can observe time or captions.
- YouTube and Netflix terms, rights-holder permission, API authorization, and Chrome Web Store review are external constraints.
- Proprietary DOM/player changes can break an extension without notice.
- Caption quality and automatic-transcription errors cannot be presented as authoritative translations.

## References

- [Chrome content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)
- [Chrome permissions](https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions)
- [Chrome `activeTab`](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab)
- [Chrome Web Store policies](https://developer.chrome.com/docs/webstore/program-policies/policies)
- [YouTube Terms](https://ca.youtube.com/t/terms)
- [YouTube Captions API](https://developers.google.com/youtube/data/guides/implementation/captions)
- [YouTube API policies](https://developers.google.com/youtube/terms/developer-policies)
- [Netflix Terms](https://help.netflix.com/legal/termsofuse)
- [Immersive Translate usage](https://immersivetranslate.com/en/docs/usage/)
- [Immersive Translate FAQ](https://immersivetranslate.com/docs/faq/)
- [Language Reactor help](https://dev.languagereactor.com/help/basic)
- [Creative Commons licenses](https://creativecommons.org/share-your-work/cclicenses/)
- [OSI licenses](https://opensource.org/licenses)
