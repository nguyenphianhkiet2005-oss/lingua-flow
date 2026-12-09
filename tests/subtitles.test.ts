import assert from "node:assert/strict";
import test from "node:test";
import { parseSubtitleFileName, parseSubtitleText, serializeSubtitleCues } from "../src/lib/media/subtitles.ts";
import { validateLanguageRoles } from "../src/lib/domain/validation.ts";

test("parses multiline SRT cues with Unicode text", () => {
  const result = parseSubtitleText(
    "1\n00:00:01,000 --> 00:00:03,500\nXin chào\nLinguaFlow!\n\n2\n00:00:04,000 --> 00:00:05,000\nこんにちは",
    "srt",
  );
  assert.equal(result.cues.length, 2);
  assert.equal(result.cues[0].text, "Xin chào\nLinguaFlow!");
  assert.equal(result.cues[0].normalizedText, "Xin chào LinguaFlow!");
  assert.equal(result.cues[1].startMs, 4000);
});

test("preserves overlapping cues and reports the warning", () => {
  const result = parseSubtitleText(
    "1\n00:00:01,000 --> 00:00:03,000\nFirst\n\n2\n00:00:02,000 --> 00:00:04,000\nSecond",
    "srt",
  );
  assert.equal(result.cues.length, 2);
  assert.ok(result.warnings.some((warning) => warning.includes("overlaps")));
});

test("skips malformed timestamps without inventing timing", () => {
  const result = parseSubtitleText("1\n00:aa:01,000 --> 00:00:03,000\nBroken", "srt");
  assert.equal(result.cues.length, 0);
  assert.ok(result.warnings.some((warning) => warning.includes("invalid timestamp")));
});

test("parses VTT timestamps without an hour component", () => {
  const result = parseSubtitleText("WEBVTT\n\n00:01.500 --> 00:03.000\nA cue", "vtt");
  assert.equal(result.format, "vtt");
  assert.equal(result.cues[0].startMs, 1500);
  assert.equal(result.cues[0].endMs, 3000);
});

test("keeps simplified and traditional Chinese as distinct language codes", () => {
  const result = validateLanguageRoles({
    interfaceLanguage: "zh-Hans",
    nativeLanguage: "zh-Hant",
    sourceLanguage: "en",
    targetLanguage: "ja",
    explanationLanguage: "vi",
  });
  assert.equal(result.ok, true);
});

test("recognizes only supported subtitle extensions", () => {
  assert.equal(parseSubtitleFileName("lesson.SRT"), "srt");
  assert.equal(parseSubtitleFileName("lesson.vtt"), "vtt");
  assert.equal(parseSubtitleFileName("lesson.txt"), null);
});

test("serializes generated cues as valid SRT and VTT", () => {
  const cues = parseSubtitleText("1\n00:00:01,250 --> 00:00:02,500\nHello world.", "srt").cues;
  assert.equal(serializeSubtitleCues(cues, "srt"), "1\n00:00:01,250 --> 00:00:02,500\nHello world.\n");
  assert.equal(serializeSubtitleCues(cues, "vtt"), "WEBVTT\n\n00:00:01.250 --> 00:00:02.500\nHello world.\n");
});
