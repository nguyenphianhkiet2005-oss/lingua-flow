import assert from "node:assert/strict";
import test from "node:test";
import { translateContextualSentence } from "../src/lib/ai/contextual-translation.ts";
import { adjacentSubtitleContext } from "../src/lib/media/subtitles.ts";
import { structuredCaptionTranslations } from "../src/lib/media/caption-study.ts";
import { lookupStudyGlossary } from "../src/app/lib/studyGlossary.ts";

test("bounded contextual senses compose translations only from supported predicates",()=>{
 const cases=[
 ["The bank was flooded.","The river overflowed.","Bờ sông bị ngập."],
 ["The bank was closed.","The customer wanted to deposit money.","Ngân hàng đã đóng cửa."],
 ["The current is low.","The voltage changed.","Dòng điện thấp."],
 ["The port is open.","The ship entered the harbor.","Cảng đang mở cửa."],
 ["The charge is positive.","We studied the proton.","Điện tích là dương."],
 ];
 for(const [sentence,evidence,reference] of cases)
  assert.deepEqual(translateContextualSentence(sentence,[evidence],"English","Vietnamese"),{translation:reference,evidence});
 assert.equal(translateContextualSentence("The bank was flooded.",["The river overflowed.","The customer requested a loan."],"English","Vietnamese"),undefined);
 assert.equal(translateContextualSentence("The port is not closed.",["TCP service"],"English","Vietnamese"),undefined);
 assert.equal(translateContextualSentence("The port is open.",["TCP service"],"English","French"),undefined);
 assert.equal(translateContextualSentence("The port is open.",[],"English","Vietnamese"),undefined);
});
test("repeated cue text resolves by nearby time and glossary, never remote evidence",()=>{
 const cues=[
  {id:"a",startMs:0,endMs:2000,text:"The network administrator found a TCP service."},
  {id:"b",startMs:2000,endMs:4000,text:"The port is closed."},
  {id:"c",startMs:20000,endMs:22000,text:"The ship entered the harbor."},
  {id:"d",startMs:22000,endMs:24000,text:"The port is closed."},
  {id:"e",startMs:40000,endMs:42000,text:"The port is closed."},
 ].map((cue,cueIndex)=>({...cue,cueIndex,normalizedText:cue.text.toLowerCase()}));
 assert.deepEqual(structuredCaptionTranslations(cues,"English","Vietnamese"),{b:"Cổng đang đóng.",d:"Cảng đang đóng cửa."});
 assert.equal(lookupStudyGlossary("port",cues[1].text,"English","Vietnamese",adjacentSubtitleContext(cues,"b"))?.meaning,"cổng");
 assert.equal(lookupStudyGlossary("port",cues[3].text,"English","Vietnamese",adjacentSubtitleContext(cues,"d"))?.meaning,"cảng");
 assert.deepEqual(adjacentSubtitleContext(cues,"e"),[]);
});
