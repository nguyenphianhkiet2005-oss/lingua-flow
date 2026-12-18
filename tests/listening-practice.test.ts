import assert from "node:assert/strict";
import test from "node:test";
import { listeningCues, matchesDictation } from "../src/lib/media/listening-practice.ts";
import type { SubtitleCue } from "../src/lib/media/subtitles.ts";
const cue = (text: string, startMs = 0, endMs = 3000): SubtitleCue => ({id:text, cueIndex:0, startMs, endMs, text, normalizedText:text});
test("dictation preserves values, signs and negation while ignoring sentence punctuation and case", () => {
  assert.equal(matchesDictation("the train leaves at 7:15 not 7:50", "The train leaves at 7:15, not 7:50."), true);
  assert.equal(matchesDictation("The train leaves at 7:15 or 7:50", "The train leaves at 7:15, not 7:50."), false);
  assert.equal(matchesDictation("The train leaves at 715 not 750", "The train leaves at 7:15, not 7:50."), false);
  assert.equal(matchesDictation("The temperature is 2.5 degrees", "The temperature is -2.5 degrees."), false);
  assert.equal(matchesDictation("The temperature is 25 degrees", "The temperature is 2.5 degrees."), false);
  assert.equal(matchesDictation("It increased by 5", "It increased by 5%."), false);
  assert.equal(matchesDictation("I don’t know!", "I don't know."), true);
  assert.equal(matchesDictation("Tôi học tiếng Việt.", "Tôi học tiếng Việt"), true);
  assert.equal(matchesDictation("...", "!"), false);
});
test("selects genuinely timed short speech-like cues without supplying made-up questions", () => {
  const valid = cue("The telescope uses a mirror.");
  assert.deepEqual(listeningCues([valid, cue("[Music]"), cue("♪ singing"), cue("   "), cue("Only", 200, 300), cue("Long speech", 0, 31000), cue("Invalid", -1, 500), cue("Invalid", 0, Infinity)]), [valid]);
});
