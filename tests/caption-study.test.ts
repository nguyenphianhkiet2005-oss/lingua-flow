import test from "node:test";
import assert from "node:assert/strict";
import { captionWork, savedCaptionTranslations } from "../src/lib/media/caption-study.ts";
import type { SavedSentence } from "../src/app/lib/demoData.ts";

const cues = [
  { id: "a", cueIndex: 0, startMs: 0, endMs: 500, text: "The train leaves at 7:15, not 7:50.", normalizedText: "The train leaves at 7:15, not 7:50." },
  { id: "b", cueIndex: 1, startMs: 500, endMs: 1000, text: "The firewall blocks unauthorized network traffic.", normalizedText: "The firewall blocks unauthorized network traffic." },
  { id: "c", cueIndex: 2, startMs: 1000, endMs: 1500, text: "The firewall blocks unauthorized network traffic.", normalizedText: "The firewall blocks unauthorized network traffic." },
];
const record: SavedSentence = {id:"x", lessonId:"lesson", sourceCueId:"b", sourceText:cues[1].text, language:"English", targetLanguage:"Vietnamese", source:"fixture", savedAt:"2026-12-18", translationOrigin:"learner", translation:"Tường lửa chặn lưu lượng mạng trái phép."};

test("saved cue correction is exact to lesson, pair, cue ID and source; never projected onto repeated or joined cues", () => {
  const map=savedCaptionTranslations(cues,[record],"lesson","English","Vietnamese");
  assert.deepEqual(map,{b:{text:record.translation,origin:"learner"}});
  for(const item of [{...record,lessonId:"other"},{...record,targetLanguage:"French"},{...record,sourceCueId:"other"},{...record,sourceText:record.sourceText+" More."},{...record,translation:"Translation unavailable in local-only mode."},{...record,translationOrigin:"sample" as const}]) assert.deepEqual(savedCaptionTranslations(cues,[item],"lesson","English","Vietnamese"),{});
});
test("saved numeric error is blocked even when model fallback exists, exact learner edit restores it", () => {
  const wrong={...record,sourceCueId:"a",sourceText:cues[0].text,translation:"Tàu khởi hành lúc 7:15, không phải 7:40."};
  const bad=savedCaptionTranslations(cues,[wrong],"lesson","English","Vietnamese");
  assert.equal(bad.a.blocked,true);
  assert.deepEqual(captionWork(cues,{a:"Tàu khởi hành lúc 7:15, không phải 7:50."},bad,{}),{available:0,blocked:1,pending:[cues[1],cues[2]]});
  const fixed=savedCaptionTranslations(cues,[{...wrong,translation:"Tàu khởi hành lúc 7:15, không phải 7:50."}],"lesson","English","Vietnamese");
  assert.deepEqual(captionWork(cues,{},fixed,{a:{text:cues[0].text},c:{text:cues[2].text}}),{available:1,blocked:1,pending:[cues[1]]});
});
test("a stale numeric error from another text does not prevent pending translation", () => {
  assert.deepEqual(captionWork(cues,{a:"model"}, {},{b:{text:"old text"}}),{available:1,blocked:0,pending:[cues[1],cues[2]]});
});
