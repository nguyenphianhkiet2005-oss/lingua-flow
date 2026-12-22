import assert from "node:assert/strict";
import test from "node:test";
import { parsePastedTranscript } from "../src/lib/media/pasted-transcript.ts";
import { adjacentSubtitleContext, buildCompleteSentenceContext } from "../src/lib/media/subtitles.ts";
import { listeningCues } from "../src/lib/media/listening-practice.ts";
import { readSubtitleImport } from "../src/lib/media/subtitle-import.ts";
import { loadPublisherCaptions } from "../src/lib/media/publisher-captions.ts";
import { findPublisherLesson, findPublisherPageLessons, findPublisherPlayback, nasaBennuFirstSight, nasaBennuSpectrometers, nasaMoonLesson, publisherLessons } from "../src/lib/media/publisher-lessons.ts";
import { adjacentPlaylistEntry, matchesPlaylistLesson, readPlaylistSession, selectPlaylistEntry } from "../src/lib/media/playlist-session.ts";
import { MAX_LOCAL_VIDEO_BYTES, parseYouTubePlaylistUrl, parseYouTubeVideoPlaylistUrl, parseYouTubeUrl, readYouTubePlaylistSelection, validateLocalVideoFile } from "../src/lib/media/source.ts";

test("recognizes a playlist while preserving watch links within a playlist", () => {
  const list = "PLG49S3nxzAnl4QDVqK-hOnoqcSKEIDDuv";
  assert.equal(parseYouTubePlaylistUrl(`https://youtube.com/playlist?list=${list}&si=abc`), list);
  assert.equal(parseYouTubePlaylistUrl(`https://example.com/playlist?list=${list}`), null);
  const watch = `https://youtube.com/watch?v=95NEPMw5ghc&list=${list}`;
  assert.equal(parseYouTubePlaylistUrl(watch), null);
  assert.equal(parseYouTubeUrl(watch)?.videoId, "95NEPMw5ghc");
});

test("shared watch and short links can explicitly open their accompanying playlist without changing the video", () => {
  const list = "PLG49S3nxzAnl4QDVqK-hOnoqcSKEIDDuv";
  for (const value of [
    `https://www.youtube.com/watch?v=vUQAc0RYjzc&list=${list}&index=3`,
    `https://youtu.be/vUQAc0RYjzc?list=${list}&si=x`,
  ]) {
    assert.equal(parseYouTubeVideoPlaylistUrl(value), list);
    assert.equal(parseYouTubePlaylistUrl(value), null);
    assert.equal(parseYouTubeUrl(value)?.videoId, "vUQAc0RYjzc");
  }
  for (const value of [
    `https://example.com/watch?v=vUQAc0RYjzc&list=${list}`,
    `https://youtube.com/watch?v=invalid&list=${list}`,
    "https://youtu.be/vUQAc0RYjzc?list=../bad",
    `https://youtube.com/playlist?list=${list}`,
  ]) assert.equal(parseYouTubeVideoPlaylistUrl(value), null);
});

test("playlist selection prefers the exact shared video over the player's initial position", () => {
  const ids = ["vUQAc0RYjzc", "invalid", "eigL8om7ulM", "vUQAc0RYjzc"];
  assert.equal(readYouTubePlaylistSelection(ids, 0, ids[2]).selectedIndex, 2);
  assert.equal(readYouTubePlaylistSelection(ids, 3, ids[0]).selectedIndex, 3);
  assert.equal(readYouTubePlaylistSelection(ids, 2, "ncd11lvOhZo").selectedIndex, 2);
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
  assert.equal(new URL(nasaMoonLesson.captionsUrl).hostname, "assets.science.nasa.gov");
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

test("publisher catalog points only to the migrated official NASA pages and caption formats", () => {
  for (const lesson of publisherLessons) {
    assert.equal(new URL(lesson.sourceUrl).hostname, "science.nasa.gov");
    assert.equal(new URL(lesson.captionsUrl).hostname, "assets.science.nasa.gov");
    assert.equal(lesson.captionsUrl.replace(/\.vtt$/, ".srt"), lesson.captionsSrtUrl);
    assert.match(lesson.captionsUrl, /-en_US\.vtt$/);
  }
});

test("separate NASA interviews sharing a page retain exact caption and playback identity", () => {
  const first = findPublisherLesson("EI9vWvtl9lA");
  const second = findPublisherLesson("HOWy7EY4sHs");
  assert.equal(first, nasaBennuFirstSight);
  assert.equal(second, nasaBennuSpectrometers);
  assert.equal(first?.sourceUrl, second?.sourceUrl);
  assert.notEqual(first?.captionsUrl, second?.captionsUrl);
  assert.match(findPublisherPlayback("EI9vWvtl9lA")?.mediaUrl ?? "", /13207_Amy_Simon_First_Sights\.webm$/);
  assert.match(findPublisherPlayback("HOWy7EY4sHs")?.mediaUrl ?? "", /13207_Amy_Simon_Spectrometers\.webm$/);
  for (const id of ["eigL8om7ulM", "ncd11lvOhZo", "yrE0fEEChu4", first?.sourceUrl ?? ""]) {
    assert.equal(findPublisherPlayback(id), undefined);
  }
});

test("publisher loader selects valid VTT without requesting SRT", async () => {
  const called: string[] = [];
  const cues = await loadPublisherCaptions(nasaMoonLesson, async (url, init) => {
    called.push(url);
    assert.equal(init.redirect, "error");
    return new Response("WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nA test cue.\n");
  });
  assert.deepEqual(called, [nasaMoonLesson.captionsUrl]);
  assert.equal(cues[0].startMs, 1000);
  assert.equal(cues[0].text, "A test cue.");
});

test("publisher loader tries official SRT when VTT is missing, invalid or unavailable", async () => {
  for (const invalid of [() => new Response("", {status: 404}), () => new Response("<html>unavailable</html>"), () => { throw new Error("redirect"); }]) {
    const called: string[] = [];
    const cues = await loadPublisherCaptions(nasaMoonLesson, async url => {
      called.push(url);
      return url === nasaMoonLesson.captionsUrl
        ? invalid()
        : new Response("1\n00:00:01,000 --> 00:00:03,000\nA migrated cue.\n");
    });
    assert.deepEqual(called, [nasaMoonLesson.captionsUrl, nasaMoonLesson.captionsSrtUrl]);
    assert.equal(cues[0].text, "A migrated cue.");
  }
});

test("official SRT fallback accepts one-digit hours and decimal dots without accepting HTML", async () => {
  const calls: string[] = [];
  const cues = await loadPublisherCaptions(nasaBennuSpectrometers, async url => {
    calls.push(url);
    return url.endsWith(".vtt")
      ? new Response("", {status: 503})
      : new Response("1\n0:00:07.680 --> 0:00:11.060\nThe instrument measures light.\n");
  });
  assert.deepEqual(calls, [nasaBennuSpectrometers.captionsUrl, nasaBennuSpectrometers.captionsSrtUrl]);
  assert.deepEqual(cues.map(cue => [cue.startMs,cue.endMs,cue.text]), [[7680,11060,"The instrument measures light."]]);
});

test("publisher loader rejects invalid or oversized captions in both formats", async () => {
  await assert.rejects(() => loadPublisherCaptions(nasaMoonLesson, async () => new Response("<html>unavailable</html>")), /unavailable/);
  await assert.rejects(() => loadPublisherCaptions(nasaMoonLesson, async () => new Response("a".repeat(250001))), /unavailable/);
});

test("playlist selection keeps original positions and ignores malformed video IDs", () => {
  const ids = ["vUQAc0RYjzc", "invalid", "eigL8om7ulM", "vUQAc0RYjzc"];
  assert.deepEqual(readYouTubePlaylistSelection(ids, 2), {
    entries: [{ id: ids[0], index: 0 }, { id: ids[2], index: 2 }, { id: ids[3], index: 3 }],
    selectedIndex: 2, total: 4,
  });
  for (const position of [-1, 1, 44, NaN, 1.5]) assert.equal(readYouTubePlaylistSelection(ids, position).selectedIndex, 0);
  assert.deepEqual(readYouTubePlaylistSelection(undefined, -1), { entries: [], selectedIndex: null, total: 0 });
  assert.deepEqual(readYouTubePlaylistSelection(["bad"], 0), { entries: [], selectedIndex: null, total: 1 });
});

test("playlist continuation preserves original positions and cannot attach a different video", () => {
  const session = readPlaylistSession({
    playlistId: "PLabc123", entries: [{ id: "abc123_XYZ0", index: 0 }, { id: "95NEPMw5ghc", index: 2 }, { id: "abc123_XYZ0", index: 3 }],
    total: 4, selectedIndex: 2, openedLessonId: "lesson-123",
  });
  assert.ok(session);
  assert.equal(adjacentPlaylistEntry(session, -1)?.index, 0);
  assert.equal(adjacentPlaylistEntry(session, 1)?.index, 3);
  assert.equal(matchesPlaylistLesson(session, "lesson-123", "95NEPMw5ghc"), true);
  assert.equal(matchesPlaylistLesson(session, "lesson-123", "abc123_XYZ0"), false);
  assert.equal(matchesPlaylistLesson(session, "lesson-999", "95NEPMw5ghc"), false);
  assert.equal(selectPlaylistEntry(session, 1), session);
  const next = selectPlaylistEntry(session, 3);
  assert.equal(next.openedLessonId, undefined);
  assert.equal(adjacentPlaylistEntry(next, 1), undefined);
  assert.equal(adjacentPlaylistEntry(selectPlaylistEntry(session, 0), -1), undefined);
  for (const invalid of [
    {}, { ...session, playlistId: "../wrong" }, { ...session, selectedIndex: 1 },
    { ...session, entries: [...session.entries, session.entries[0]] },
    { ...session, entries: [{ id: "invalid", index: 2 }] }, { ...session, total: 2 },
  ]) assert.equal(readPlaylistSession(invalid), null);
});

test("paste visible transcript with start times and explicit final boundary without inventing verified clip timing", () => {
  const result = parsePastedTranscript("0:02\r\nThe telescope uses a mirror.\r\n0:08\r\nThe train leaves at 7:15, not 7:50.\r\nDo not open the door.", "0:12");
  assert.ok(result.ok);
  assert.deepEqual(result.cues.map(cue => [cue.startMs, cue.endMs, cue.text, cue.origin]), [
    [2000, 8000, "The telescope uses a mirror.", "pasted-start"],
    [8000, 12000, "The train leaves at 7:15, not 7:50. Do not open the door.", "pasted-start"],
  ]);
  assert.equal(listeningCues(result.cues).length, 0);
  assert.deepEqual(adjacentSubtitleContext(result.cues, result.cues[1].id), []);
  const fragments = parsePastedTranscript("1:02:03 The telescope\n1:02:05 uses a mirror.", "1:02:10");
  assert.ok(fragments.ok);
  assert.equal(fragments.cues[0].startMs, 3723000);
  assert.equal(buildCompleteSentenceContext(fragments.cues, fragments.cues[0].id), undefined);
});

test("paste rejects invalid clocks, missing or duplicate boundaries and untimed text", () => {
  for (const [text, end] of [
    ["", "0:10"], ["Transcript\n0:01\nExample", "0:10"], ["0:99\nExample", "2:00"],
    ["0:05\nFirst\n0:05\nSecond", "0:10"], ["0:05\nFirst\n0:02\nSecond", "0:10"],
    ["0:05\n0:08\nSecond", "0:10"], ["0:01\nFirst\n0:08", "0:10"],
    ["0:05 Example", "0:05"], ["0:05 Example", ""], ["0:05 Example", "25:00:00"],
    ["00:00:01,000 --> 00:00:02,000\nExample", "0:10"], ["0:01\n" + "x".repeat(4001), "0:10"],
  ]) assert.equal(parsePastedTranscript(text, end).ok, false, text.slice(0, 50));
});

test("caption language decisions never guess missing, unsupported or ambiguous tags", async () => {
  const { resolveCaptionLanguage } = await import("../src/lib/media/caption-language.ts");
  for (const [tag, expected] of [["en-US", "English"], ["FR-ca", "French"], ["zh-Hant-TW", "Chinese (Traditional)"], ["zh-Hans", "Chinese (Simplified)"], ["vi", "Vietnamese"]]) {
    assert.equal(resolveCaptionLanguage(tag), expected);
  }
  for (const tag of [undefined, null, "", "unknown", "pt-BR", "zh", "zh-MO", "en<script>", "constructor", 1]) {
    assert.equal(resolveCaptionLanguage(tag), undefined);
  }
});

test("publisher article links resolve only exact reviewed pages and retain shared video choices", () => {
  assert.deepEqual(findPublisherPageLessons(nasaMoonLesson.sourceUrl).map(x => x.videoId), [nasaMoonLesson.videoId]);
  assert.deepEqual(findPublisherPageLessons(nasaBennuFirstSight.sourceUrl.slice(0,-1) + "?utm_source=share#video").map(x => x.videoId),
    [nasaBennuFirstSight.videoId, nasaBennuSpectrometers.videoId]);
  for (const url of [
    "https://science.nasa.gov/svs/unknown/",
    "https://science.nasa.gov.evil.example/svs/osiris-rex-social-media-interviews/",
    "http://science.nasa.gov/svs/osiris-rex-social-media-interviews/",
    "https://user@science.nasa.gov/svs/osiris-rex-social-media-interviews/",
    "https://science.nasa.gov:8443/svs/osiris-rex-social-media-interviews/",
    nasaMoonLesson.sourceUrl + "other/",
    nasaMoonLesson.captionsUrl,
  ]) assert.deepEqual(findPublisherPageLessons(url), [], url);
});
