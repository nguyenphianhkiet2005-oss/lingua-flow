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
