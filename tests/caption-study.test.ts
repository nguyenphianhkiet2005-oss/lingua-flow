import test from "node:test";
import assert from "node:assert/strict";
import { captionWork, joinedCaptionAnswers, joinedCaptionGroups, joinedCaptionWork, savedCaptionTranslations } from "../src/lib/media/caption-study.ts";
import { modelSemanticWarning, preservesSubtitleFacts, correctKnownTranslation } from "../src/lib/ai/local-translation.ts";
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


const timed = (texts: string[], starts?: number[]) => texts.map((text,cueIndex) => ({id:`g-${cueIndex}`,cueIndex,startMs:starts?.[cueIndex] ?? cueIndex*1000,endMs:(starts?.[cueIndex] ?? cueIndex*1000)+1000,text,normalizedText:text}));
test("joined groups are exact bounded ranges including recognized numerical continuation",()=>{
 const parts=timed(["The telescope","uses a mirror.","The sample contains","2.75 grams","of sand.","The port is closed."]);
 const groups=joinedCaptionGroups(parts,"English","Vietnamese");
 assert.deepEqual(groups.map(g=>[g.text,g.cueIds,g.startMs,g.endMs]),[
  ["The telescope uses a mirror.",["g-0","g-1"],0,2000],
  ["The sample contains 2.75 grams of sand.",["g-2","g-3","g-4"],2000,5000],
 ]);
 const answers=joinedCaptionAnswers(groups,[],{},"lesson","English","Vietnamese");
 assert.equal(answers[groups[0].key].text,"Kính thiên văn sử dụng một tấm gương.");
 assert.equal(answers[groups[1].key].text,"Mẫu chứa 2,75 gam cát.");
 assert.deepEqual(joinedCaptionWork(parts,groups,answers,{}),{pending:[parts[5]],covered:5,blocked:0});
 assert.deepEqual(joinedCaptionGroups(parts,"English","French"),[]);
 assert.deepEqual(joinedCaptionGroups(timed(["The camera","uses a lens."],[0,3000]),"English","Vietnamese"),[]);
 assert.deepEqual(joinedCaptionGroups(timed(["The camera","uses","a fine","lens."]),"English","Vietnamese"),[]);
});
test("saved complete sentence is separate from cue and guards the full range",()=>{
 const parts=timed(["The train leaves at 7:15,","not 7:50."]);
 const groups=joinedCaptionGroups(parts,"English","Vietnamese"),group=groups[0];
 const answer={...record,sourceCueId:parts[1].id,sourceText:group.text,translation:"Tàu khởi hành lúc 7:15, không phải 7:40."};
 const blocked=joinedCaptionAnswers(groups,[answer],{},"lesson","English","Vietnamese");
 assert.equal(blocked[group.key].blocked,true);
 assert.deepEqual(joinedCaptionWork(parts,groups,blocked,{}),{pending:[],covered:0,blocked:2});
 assert.deepEqual(savedCaptionTranslations(parts,[answer],"lesson","English","Vietnamese"),{});
 const fixed=joinedCaptionAnswers(groups,[{...answer,translation:"Tàu rời ga lúc 7:15, không phải 7:50."}],{},"lesson","English","Vietnamese");
 assert.equal(fixed[group.key].origin,"learner");assert.equal(fixed[group.key].text,"Tàu rời ga lúc 7:15, không phải 7:50.");
});
test("model answer uses full source identity and pair; failed group does not requeue fragments",()=>{
 const parts=timed(["Do not open","the door until the train stops."]);
 const groups=joinedCaptionGroups(parts,"English","Vietnamese"),group=groups[0];
 const model={sourceText:group.text,translation:"Đừng mở cửa cho đến khi tàu dừng lại.",sourceLanguage:"English",targetLanguage:"Vietnamese"};
 assert.deepEqual(joinedCaptionAnswers(groups,[],{[group.key]:model},"lesson","English","Vietnamese"),{[group.key]:{text:model.translation,origin:"model"}});
 assert.deepEqual(joinedCaptionAnswers(groups,[],{[group.key]:{...model,sourceText:"different"}},"lesson","English","Vietnamese"),{});
 assert.deepEqual(joinedCaptionAnswers(groups,[],{[group.key]:{...model,targetLanguage:"French"}},"lesson","English","Vietnamese"),{});
 assert.deepEqual(joinedCaptionWork(parts,groups,{},{}),{pending:parts,covered:0,blocked:0});
 assert.deepEqual(joinedCaptionWork(parts,groups,{}, {[group.key]:group.text}),{pending:[],covered:0,blocked:2});
});

test("optical dimension keeps micrometer scale, signed quantity and rejected alternative",()=>{
 const source="The filter removes particles larger than 0.8 micrometers.";
 assert.equal(preservesSubtitleFacts(source,"Bộ lọc thải các hạt ra hơn 0,8 mét."),false);
 for(const unit of ["micromet","micrômét","µm","μm","micrometers"]) assert.equal(preservesSubtitleFacts(source,"Bộ lọc loại bỏ các hạt lớn hơn 0,8 "+unit+"."),true,unit);
 const contrast="The tolerance is 3.25 micrometres, not 32 micrometres.";
 assert.equal(preservesSubtitleFacts(contrast,"Dung sai là 3,25 µm, không phải 32 µm."),true);
 assert.equal(preservesSubtitleFacts(contrast,"Dung sai là 3,25 µm, không phải 32 mm."),false);
 assert.equal(preservesSubtitleFacts(contrast,"Dung sai là 3,25 µm, và 32 µm."),false);
 assert.equal(preservesSubtitleFacts("The offset is minus 2 micrometers.","Độ lệch là âm 2 micromet."),true);
 assert.equal(preservesSubtitleFacts("The offset is minus 2 micrometers.","Độ lệch là 2 micromet."),false);
 assert.equal(correctKnownTranslation(source,"Bộ lọc thải các hạt ra hơn 0,8 mét."),"Bộ lọc thải các hạt ra hơn 0,8 mét."); // no invented correction
});
test("observed optics and encrypted backup omissions are flagged, not mistaken for semantic approval",()=>{
 const optics="The infrared spectrometer measures wavelengths, not the mass of the rocks.";
 assert.match(modelSemanticWarning(optics,"đo mét kính, không phải khối lượng của đá.")??"",/spectrometer/);
 assert.match(modelSemanticWarning(optics,"Máy quang phổ hồng ngoại đo, không phải khối lượng của đá.")??"",/wavelength/);
 assert.equal(modelSemanticWarning(optics,"Máy quang phổ hồng ngoại đo bước sóng, chứ không đo khối lượng của đá."),undefined);
 assert.equal(modelSemanticWarning("The spectrometers use a prism.","Các phổ kế sử dụng lăng kính."),undefined);
 assert.match(modelSemanticWarning("The backup is encrypted even when the network is disconnected.","Hỗ trợ hỗ trợ ngay cả khi mạng bị ngắt.")??"",/encrypted backup/);
 assert.equal(modelSemanticWarning("Encrypt the backup before moving it.","Mã hóa bản sao lưu trước khi di chuyển nó."),undefined);
 assert.equal(modelSemanticWarning("The wedding backup plan is ready.","Phương án dự phòng cho đám cưới đã sẵn sàng."),undefined);
});
