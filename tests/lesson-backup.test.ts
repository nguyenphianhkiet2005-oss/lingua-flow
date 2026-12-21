import assert from "node:assert/strict";
import test from "node:test";
import { parsePortableLessons, planTranscriptRestore, type PortableLesson } from "../src/app/lib/lessonBackup.ts";

const sample: PortableLesson = { lesson: { id: "lesson-1", title: "Optics", source: "Pasted transcript", sourceType: "youtube",
  sourceUrl: "https://www.youtube.com/watch?v=WlOslEy3ztg", language: "English", sourceLanguage: "English", targetLanguage: "Vietnamese",
  createdAt: "2026-12-21T00:00:00Z", overview: {keywords: ["telescope"], excerpt: "The telescope uses a mirror."} },
  cues: [{id:"cue-1", cueIndex:0, startMs:2000, endMs:8000, text:"The telescope uses a mirror.", normalizedText:"The telescope uses a mirror.", origin:"pasted-start"},
    {id:"cue-2", cueIndex:1, startMs:8000, endMs:15000, text:"The train leaves at 7:15, not 7:50.", normalizedText:"The train leaves at 7:15, not 7:50.", origin:"pasted-start"}] };

test("portable transcripts preserve IDs, cue timing, provenance, and language pair", () => {
  assert.deepEqual(parsePortableLessons(JSON.parse(JSON.stringify([sample]))), [sample]);
});

test("local audio recovery stays local-only and excludes media object URLs", () => {
  const linked = {...sample, lesson: {...sample.lesson, generatedFromAudio:true, localPlaybackOnly:true},
    cues: sample.cues.map(cue=>({...cue, origin:"local-asr" as const})), localVideo:{objectUrl:"blob:private"} };
  const restored = parsePortableLessons([linked])[0];
  assert.equal(restored.lesson.localPlaybackOnly,true);
  assert.equal(restored.cues[0].origin,"local-asr");
  assert(!JSON.stringify(restored).includes("blob:private"));
  assert.throws(()=>parsePortableLessons([{...linked,lesson:{...linked.lesson,localPlaybackOnly:false}}]),/lesson metadata/);
});

test("invalid timestamps, duplicate IDs, unsafe source URLs and altered normalized text are rejected", () => {
  assert.throws(()=>parsePortableLessons([sample,sample]), /duplicate lesson/);
  assert.throws(()=>parsePortableLessons([{...sample,cues:[sample.cues[0],sample.cues[0]]}]), /duplicate subtitle/);
  assert.throws(()=>parsePortableLessons([{...sample,cues:[{...sample.cues[0],endMs:1000}]}]), /subtitle cue/);
  assert.throws(()=>parsePortableLessons([{...sample,cues:[{...sample.cues[0],normalizedText:"different"}]}]), /subtitle cue/);
  assert.throws(()=>parsePortableLessons([{...sample,lesson:{...sample.lesson,sourceUrl:"javascript:alert(1)"}}]), /lesson metadata/);
});

test("restore preserves current lesson and skips repeated IDs", () => {
  const other = {...sample,lesson:{...sample.lesson,id:"lesson-2"}};
  assert.deepEqual(planTranscriptRestore([sample.lesson],[sample,other]),{added:[other],skipped:["lesson-1"]});
});

test("version-one exports accept optional transcripts and old exports remain valid", async () => {
  const { parseDataImport } = await import("../src/app/lib/dataTransfer.ts");
  const old = {app:"linguaflow",version:1,data:{vocabulary:[],history:[],settings:{}}};
  assert.equal(parseDataImport(old).data.portableLessons,undefined);
  assert.deepEqual(parseDataImport({...old,data:{...old.data,portableLessons:[sample]}}).data.portableLessons,[sample]);
  assert.throws(()=>parseDataImport({...old,data:{...old.data,portableLessons:[{...sample,cues:[]}]}}),/transcript backup/);
});
