import test from "node:test";
import assert from "node:assert/strict";
import { prepareTranscriptionCues, editTranscriptionCue, confirmTranscriptionCues } from "../src/lib/media/transcription-cues.ts";

test("ASR drops missing, negative, non-finite, empty and out-of-range timestamps instead of fabricating intervals", () => {
  const r = prepareTranscriptionCues([
    {text:"missing timestamp"},
    {timestamp:[0,null],text:"missing end"},
    {timestamp:[-1,1],text:"negative"},
    {timestamp:[0,0],text:"empty timing"},
    {timestamp:[0,1],text:" "},
    {timestamp:[0,Infinity],text:"Infinity"},
    {timestamp:[0,1],text:" first  sentence "},
    {timestamp:[1,2.12],text:"second"},
    {timestamp:[1.5,3],text:"outside"},
  ],2000);
  assert.equal(r.dropped,7);
  assert.deepEqual(r.cues.map(c=>[c.startMs,c.endMs,c.normalizedText,c.origin]),[[0,1000,"first sentence","local-asr"],[1000,2000,"second","local-asr"]]);
});

test("review edits preserve timestamp and provenance; empty text cannot be applied", () => {
  const {cues} = prepareTranscriptionCues([{timestamp:[0,1],text:"The telescope uses a mayor."}],1000);
  const blank = editTranscriptionCue(cues,cues[0].id," ");
  assert.equal(confirmTranscriptionCues(blank),null);
  const changed = editTranscriptionCue(cues,cues[0].id," The telescope uses a mirror. ");
  const confirmed = confirmTranscriptionCues(changed);
  assert.equal(confirmed?.[0].text,"The telescope uses a mirror.");
  assert.equal(confirmed?.[0].normalizedText,"The telescope uses a mirror.");
  assert.equal(confirmed?.[0].id,cues[0].id);
  assert.equal(confirmed?.[0].endMs,1000);
  assert.equal(confirmed?.[0].origin,"local-asr");
  assert.equal(cues[0].text,"The telescope uses a mayor.");
});
