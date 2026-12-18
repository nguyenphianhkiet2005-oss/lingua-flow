import test from "node:test";
import assert from "node:assert/strict";
import { translateStructuredSentence } from "../src/lib/ai/structured-translation.ts";
import { preservesSubtitleFacts } from "../src/lib/ai/local-translation.ts";
import { structuredCaptionTranslations, savedCaptionTranslations, captionWork } from "../src/lib/media/caption-study.ts";
import type { SavedSentence } from "../src/app/lib/demoData.ts";

const cases = [
 ["The telescope uses a mirror.", "Kính thiên văn sử dụng một tấm gương."],
 ["The train leaves at 7:15, not 7:50.", "Tàu khởi hành lúc 7:15, không phải 7:50."],
 ["The firewall blocks unauthorized network traffic.", "Tường lửa chặn lưu lượng mạng trái phép."],
 ["The sensor does not detect smoke.", "Cảm biến không phát hiện khói."],
 ["The router forwards packets between networks.", "Bộ định tuyến chuyển tiếp các gói tin giữa các mạng."],
 ["The package weighs 2.5 kilograms, not 25.", "Kiện hàng nặng 2,5 kg, không phải 25 kg."],
 ["The pump operates at 12:05, not 12:50.", "Máy bơm hoạt động lúc 12:05, không phải 12:50."],
 ["The sample contains 1.5 grams of salt.", "Mẫu chứa 1,5 gam muối."],
 ["The firewall does not block incoming connections.", "Tường lửa không chặn các kết nối đến."],
 ["The router forwards packets to the next hop.", "Bộ định tuyến chuyển tiếp các gói tin đến nút kế tiếp."],
 ["The smoke detector doesn't detect smoke.", "Máy dò khói không phát hiện khói."],
 ["The parcel weighs 3.75 kilograms, not 37.", "Kiện hàng nặng 3,75 kg, không phải 37 kg."],
 ["The meeting starts at 09:20, not at 09:40.", "Cuộc họp bắt đầu lúc 09:20, không phải 09:40."],
 ["The sample contains 3.25 grams of sugar.", "Mẫu chứa 3,25 gam đường."],
 ["The camera uses a lens.", "Máy ảnh sử dụng một thấu kính."],
] as const;
test("closed grammar composes positive/negative actions, new time contrasts and new mass values without changing facts", () => {
 for (const [source, expected] of cases) {
  const result=translateStructuredSentence(source,"English","Vietnamese");
  assert.equal(result?.translation,expected,source);
  assert(preservesSubtitleFacts(source,expected),source);
 }
});
test("abstains on extra words, ambiguity, other tenses, questions, unknown terminology, incomplete sentences and other languages", () => {
 for (const source of [
 "The firewall sometimes blocks incoming connections.", "The firewall blocks incoming connections?",
 "The firewall does not block all incoming connections.", "The firewall does not blocks incoming connections.",
 "The router forwarded packets between networks.", "The server should accept incoming connections.",
 "The telescope uses a mirror", "The telescope uses a mirror. The lens is broken.",
 "The sample contains -1.5 grams of salt.", "The sample contains 1.5 grams of salt and sugar.",
 "The parcel weighs 2.5 kilograms, not 2.5.", "The pump operates at 12:05, not 12:05.",
 "The pump operates at 12:05 PM, not 12:50 PM.", "The river bank was flooded after heavy rain.",
 ]) assert.equal(translateStructuredSentence(source,"English","Vietnamese"),undefined,source);
 assert.equal(translateStructuredSentence(cases[0][0],"English","French"),undefined);
 assert.equal(translateStructuredSentence(cases[0][0],"Spanish","Vietnamese"),undefined);
});
test("caption rules preserve exact timed source, saved rule provenance, manual correction precedence and pair separation", () => {
 const cue={id:"a",cueIndex:0,startMs:0,endMs:3000,text:cases[8][0],normalizedText:cases[8][0]};
 const unknown={...cue,id:"b",cueIndex:1,text:"The firewall sometimes blocks incoming connections."};
 const rules=structuredCaptionTranslations([cue,unknown],"English","Vietnamese");
 assert.deepEqual(rules,{a:cases[8][1]});
 assert.deepEqual(structuredCaptionTranslations([cue],"English","French"),{});
 const saved:SavedSentence={id:"s",lessonId:"l",sourceCueId:"a",sourceText:cue.text,language:"English",targetLanguage:"Vietnamese",source:"fixture",savedAt:"2026-12-18",translation:cases[8][1],translationOrigin:"local-rule"};
 assert.deepEqual(savedCaptionTranslations([cue],[saved],"l","English","Vietnamese"),{a:{text:cases[8][1],origin:"rule"}});
 const edited=savedCaptionTranslations([cue],[{...saved,translation:"Tường lửa không ngăn các kết nối đến.",translationOrigin:"learner"}],"l","English","Vietnamese");
 assert.equal(edited.a.origin,"learner");
 assert.deepEqual(captionWork([cue,unknown],rules,edited,{}),{available:1,blocked:0,pending:[unknown]});
});
