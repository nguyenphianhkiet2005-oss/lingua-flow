import assert from "node:assert/strict";
import test from "node:test";
import { chooseAudioMime, microphoneError, validRecording } from "../src/lib/media/speaking-practice.ts";
import { parseDataImport } from "../src/app/lib/dataTransfer.ts";
test("choose supported audio-only recording format, permit browser default", () => {
  assert.equal(chooseAudioMime(mime => mime === "audio/mp4"), "audio/mp4");
  assert.equal(chooseAudioMime(() => true), "audio/webm;codecs=opus");
  assert.equal(chooseAudioMime(() => false), undefined);
});
test("reject empty, too short or unbounded recordings and describe permission errors", () => {
  assert.equal(validRecording(1000, 2000), true);
  for (const [duration, bytes] of [[400, 2000], [1000, 0], [Infinity, 2000], [34000, 2000], [1000, 17*1024*1024]]) assert.equal(validRecording(duration, bytes), false);
  assert.match(microphoneError({name:"NotAllowedError"}), /từ chối/);
  assert.match(microphoneError({name:"NotFoundError"}), /Không tìm thấy/);
});
test("ungraded speaking evidence round-trips through the existing version-one import", () => {
  const attempt = {id:"s1",activity:"speaking-shadowing",sentence:"Do not open the door.",sourceCueId:"cue",sourceLanguage:"English",explanationLanguage:"Vietnamese",recordingDurationMs:2700,selfAssessment:"repeat",answeredAt:"2026-12-18T00:00:00Z"};
  const data = parseDataImport({app:"linguaflow",version:1,data:{vocabulary:[],history:[],settings:{},practiceResults:[attempt]}}).data;
  assert.deepEqual(data.practiceResults,[attempt]);
  assert.equal("isCorrect" in data.practiceResults[0], false);
});
