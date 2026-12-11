import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createCaptionState } from "../browser-extension/caption-state.js";

test("caption state suppresses duplicates and highlights the cue at playback time", () => {
  const state = createCaptionState();
  assert.equal(state.addCaption({ videoId: "fixture", text: "Hello world", currentTime: 1 }).added, true);
  assert.equal(state.addCaption({ videoId: "fixture", text: "Hello   world", currentTime: 1.4 }).added, false);
  state.setPlayback({ videoId: "fixture", currentTime: 1.5, duration: 10, playbackState: "playing" });
  assert.equal(state.getSnapshot().activeIndex, 0);
  assert.equal(state.getSnapshot().captions.length, 1);
});

test("caption state clears stale captions when the video changes", () => {
  const state = createCaptionState();
  state.addCaption({ videoId: "first", text: "First video", currentTime: 2 });
  state.addCaption({ videoId: "second", text: "Second video", currentTime: 3 });
  const snapshot = state.getSnapshot();
  assert.equal(snapshot.videoId, "second");
  assert.deepEqual(snapshot.captions.map((cue) => cue.text), ["Second video"]);
});

test("extension stability fixes retain listener cleanup and avoid cue-driven remount keys", () => {
  const youtubeContent = fs.readFileSync("browser-extension/youtube-content.js", "utf8");
  const app = fs.readFileSync("src/app/LinguaFlow.tsx", "utf8");
  assert.match(youtubeContent, /unbindVideo = \(\) => listeners\.forEach/);
  assert.match(youtubeContent, /removeEventListener\(eventName, listener\)/);
  assert.doesNotMatch(app, /lessonRuntime\?\.cues\?\.length/);
});

test("popup activation targets the current YouTube content script instead of navigating", () => {
  const popup = fs.readFileSync("browser-extension/popup.js", "utf8");
  const background = fs.readFileSync("browser-extension/background.js", "utf8");
  const content = fs.readFileSync("browser-extension/youtube-content.js", "utf8");
  assert.match(popup, /type: "OPEN_PANEL"/);
  assert.match(popup, /window\.close\(\)/);
  assert.match(background, /type: "OPEN_PANEL"/);
  assert.match(background, /tabs\.query\(\{ active: true/);
  assert.match(content, /message\?\.type === "OPEN_PANEL"/);
  assert.match(content, /panelVisible = true/);
  assert.match(popup, /type: "OPEN_LINGUAFLOW"/);
});

test("panel close hides and activation can show the same panel again", () => {
  const panel = fs.readFileSync("browser-extension/learning-panel.js", "utf8");
  const content = fs.readFileSync("browser-extension/youtube-content.js", "utf8");
  assert.match(panel, /hide: \(\) =>/);
  assert.match(panel, /show: \(\) =>/);
  assert.match(content, /destroyPanel\(\)/);
  assert.match(content, /panel\?\.show\(\)/);
});

test("learning panel uses desktop learning width and translation pipeline has warm dedupe controls", () => {
  const panel = fs.readFileSync("browser-extension/learning-panel.js", "utf8");
  const translation = fs.readFileSync("src/lib/ai/local-translation.ts", "utf8");
  assert.match(panel, /flex:0 0 clamp\(360px, 35vw, 440px\)/);
  assert.match(panel, /max-height:calc\(100vh - 96px\)/);
  assert.match(panel, /createSubtitleOverlay/);
  assert.match(panel, /bottom:72px/);
  assert.match(fs.readFileSync("browser-extension/youtube-content.js", "utf8"), /queuedTranslationCue/);
  assert.match(translation, /memoryTranslationCache/);
  assert.match(translation, /inFlightTranslations/);
  assert.match(translation, /inferenceQueue/);
});

test("extension translation is owned by an offscreen runtime and does not require localhost", () => {
  const manifest = JSON.parse(fs.readFileSync("browser-extension/manifest.json", "utf8"));
  const background = fs.readFileSync("browser-extension/background.js", "utf8");
  const offscreen = fs.readFileSync("browser-extension/offscreen.js", "utf8");
  assert.ok(manifest.permissions.includes("offscreen"));
  assert.match(background, /OFFSCREEN_TRANSLATE/);
  assert.doesNotMatch(background, /relay\(\{ type: message\.type, requestId/);
  assert.match(offscreen, /pipeline\("translation"/);
  assert.match(offscreen, /inFlight/);
});
