import assert from "node:assert/strict";
import test from "node:test";
import { readSubtitleImport } from "../src/lib/media/subtitle-import.ts";
import { findPublisherLesson, nasaMoonLesson } from "../src/lib/media/publisher-lessons.ts";
import { MAX_LOCAL_VIDEO_BYTES, parseYouTubePlaylistUrl, parseYouTubeUrl, validateLocalVideoFile } from "../src/lib/media/source.ts";

test("recognizes a playlist while preserving watch links within a playlist", () => {
  const list = "PLG49S3nxzAnl4QDVqK-hOnoqcSKEIDDuv";
  assert.equal(parseYouTubePlaylistUrl(`https://youtube.com/playlist?list=${list}&si=abc`), list);
  assert.equal(parseYouTubePlaylistUrl(`https://example.com/playlist?list=${list}`), null);
  const watch = `https://youtube.com/watch?v=95NEPMw5ghc&list=${list}`;
  assert.equal(parseYouTubePlaylistUrl(watch), null);
  assert.equal(parseYouTubeUrl(watch)?.videoId, "95NEPMw5ghc");
});

test("accepts supported YouTube URL shapes and produces an embed URL", () => {
  for (const value of [
    "https://www.youtube.com/watch?v=abc123_XYZ0",
    "https://youtu.be/abc123_XYZ0/",
    "https://youtube.com/shorts/abc123_XYZ0?feature=share",
    "https://www.youtube.com/embed/abc123_XYZ0",
    "https://www.youtube.com/live/abc123_XYZ0?si=test",
  ]) {
    assert.deepEqual(parseYouTubeUrl(value), { videoId: "abc123_XYZ0", embedUrl: "https://www.youtube.com/embed/abc123_XYZ0" });
  }
});

test("rejects unsupported or ambiguous YouTube URLs", () => {
  assert.equal(parseYouTubeUrl("https://example.com/watch?v=abc123_XYZ0"), null);
  assert.equal(parseYouTubeUrl("https://www.youtube.com/watch"), null);
  assert.equal(parseYouTubeUrl("https://www.youtube.com/watch?v=abc123_XYZ0/extra"), null);
  assert.equal(parseYouTubeUrl("javascript:alert(1)"), null);
});

test("accepts supported video MIME types and extensions", () => {
  assert.equal(validateLocalVideoFile(new File(["video"], "lesson.webm", { type: "video/webm" })), null);
  assert.equal(validateLocalVideoFile(new File(["video"], "lesson.mp4")), null);
});

test("rejects unsupported, empty, and oversized video files", () => {
  assert.match(validateLocalVideoFile(new File(["text"], "notes.txt")) ?? "", /browser-compatible video/);
  assert.match(validateLocalVideoFile(new File([], "empty.mp4")) ?? "", /empty/);
  assert.match(validateLocalVideoFile(new File(["video"], "large.mp4"), 2) ?? "", /too large/);
  assert.equal(MAX_LOCAL_VIDEO_BYTES, 512 * 1024 * 1024);
});
test("only prepares publisher captions for an exact catalog match", () => {
  const supported = parseYouTubeUrl("https://youtu.be/vUQAc0RYjzc?t=12");
  assert.ok(supported);
  assert.equal(findPublisherLesson(supported.videoId), nasaMoonLesson);
  assert.equal(new URL(nasaMoonLesson.captionsUrl).hostname, "svs.gsfc.nasa.gov");
  assert.equal(findPublisherLesson("yrE0fEEChu4"), undefined);
});

test("rejects invalid video ID lengths before sending a caption request", () => {
  assert.equal(parseYouTubeUrl("https://youtu.be/abcdef"), null);
  assert.equal(parseYouTubeUrl("https://youtu.be/abcdefghijklm"), null);
});

test("attaches a timed subtitle file to the exact failed YouTube video", async () => {
  const file = new File(["1\n00:00:01,000 --> 00:00:03,000\nThe telescope uses a mirror.\n"], "lesson.srt");
  const result = await readSubtitleImport(file, "WlOslEy3ztg");
  assert.ok(result.ok);
  assert.equal(result.sourceType, "youtube");
  assert.equal(result.sourceUrl, "https://www.youtube.com/watch?v=WlOslEy3ztg");
  assert.equal(result.source, "YouTube · Phụ đề từ tệp");
  assert.equal(result.cues[0].startMs, 1000);
  assert.equal(result.cues[0].endMs, 3000);
  assert.equal(result.cues[0].text, "The telescope uses a mirror.");
  const standalone = await readSubtitleImport(file);
  assert.ok(standalone.ok);
  assert.equal(standalone.sourceType, "local");
  assert.equal(standalone.sourceUrl, undefined);
});

test("rejects empty, invalid, oversized and incorrectly targeted subtitle imports", async () => {
  const valid = new File(["WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nHello"], "lesson.VTT");
  assert.ok((await readSubtitleImport(valid, "WlOslEy3ztg")).ok);
  for (const file of [
    new File([], "empty.srt"),
    new File(["no timing"], "broken.vtt"),
    new File(["hello"], "text.txt"),
    new File(["a".repeat(2_000_001)], "oversized.srt"),
  ]) assert.equal((await readSubtitleImport(file, "WlOslEy3ztg")).ok, false);
  assert.equal((await readSubtitleImport(valid, "not-video")).ok, false);
});
