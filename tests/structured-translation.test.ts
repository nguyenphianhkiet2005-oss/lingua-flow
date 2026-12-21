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
 "The router had forwarded packets between networks.", "The server should accept incoming connections.",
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

test("shared rule selection distinguishes structure, nearby evidence, and abstention", async () => {
 const { sentenceRuleSuggestion } = await import("../src/lib/ai/sentence-translation-choice.ts");
 assert.deepEqual(sentenceRuleSuggestion("The server doesn't store encrypted passwords.","English","Vietnamese"),{
  translation:"Máy chủ không lưu trữ mật khẩu đã mã hóa.",kind:"structured"
 });
 assert.deepEqual(sentenceRuleSuggestion("The current is too high.","English","Vietnamese",["The battery supplies voltage."]),{
  translation:"Dòng điện quá lớn.",kind:"contextual",evidence:"The battery supplies voltage."
 });
 assert.equal(sentenceRuleSuggestion("The current is too high.","English","Vietnamese",["The battery supplies voltage.","The river is deep."]),undefined);
 assert.equal(sentenceRuleSuggestion("The current is too high.","English","Vietnamese"),undefined);
 assert.equal(sentenceRuleSuggestion("The telescope uses a mirror.","English","French"),undefined);
 assert.equal(sentenceRuleSuggestion("The telescope","English","Vietnamese"),undefined);
});

test("saved study answers reuse only exact source and pair, rejecting blocked old model output", async () => {
 const { usableSavedStudyAnswer } = await import("../src/lib/ai/sentence-translation-choice.ts");
 const saved:SavedSentence={id:"s",sourceText:"The train leaves at 7:15, not 7:50.",language:"English",targetLanguage:"Vietnamese",source:"fixture",savedAt:"2026-12-18",translation:"Tàu rời ga lúc 7:15, không phải 7:50.",translationOrigin:"learner"};
 assert.equal(usableSavedStudyAnswer(saved,saved.sourceText,"English","Vietnamese"),saved.translation);
 assert.equal(usableSavedStudyAnswer(saved,"The train leaves at 7:15,","English","Vietnamese"),undefined);
 assert.equal(usableSavedStudyAnswer(saved,saved.sourceText,"English","French"),undefined);
 assert.equal(usableSavedStudyAnswer({...saved,translation:"Tàu rời ga lúc 7:15, không phải 7:40."},saved.sourceText,"English","Vietnamese"),undefined);
 const wrong:SavedSentence={...saved,sourceText:"The river bank was flooded after heavy rain.",translation:"Nước sông ngập tràn sau cơn mưa lớn.",translationOrigin:"local-model"};
 assert.equal(usableSavedStudyAnswer(wrong,wrong.sourceText,"English","Vietnamese"),undefined);
 assert.equal(usableSavedStudyAnswer({...wrong,translationOrigin:"learner"},wrong.sourceText,"English","Vietnamese"),wrong.translation);
 const french:SavedSentence={...saved,targetLanguage:"French",translation:"Le train part à 7 h 15, pas à 7 h 50."};
 assert.equal(usableSavedStudyAnswer(french,french.sourceText,"English","French"),french.translation);
});

test("composes technical relations across tense, negation, quantity and event without matching extra clauses", () => {
 const added = [
  [
    "The router did not forward a packet.",
    "Bộ định tuyến đã không chuyển tiếp một gói tin."
  ],
  [
    "The router forwarded the packets.",
    "Bộ định tuyến đã chuyển tiếp các gói tin."
  ],
  [
    "The router does not forward multicast packets.",
    "Bộ định tuyến không chuyển tiếp các gói tin đa hướng."
  ],
  [
    "The temporary password expires after 12 hours.",
    "Mật khẩu tạm thời hết hạn sau 12 giờ."
  ],
  [
    "The password does not expire after 7 days.",
    "Mật khẩu không hết hạn sau 7 ngày."
  ],
  [
    "The password expires after 45 days.",
    "Mật khẩu hết hạn sau 45 ngày."
  ],
  [
    "The network switch is connected to the router.",
    "Bộ chuyển mạch được kết nối với bộ định tuyến."
  ],
  [
    "The switch was not connected to the firewall.",
    "Bộ chuyển mạch đã không được kết nối với tường lửa."
  ],
  [
    "Do not disconnect the cable before the installation finishes.",
    "Đừng ngắt kết nối cáp trước khi quá trình cài đặt hoàn tất."
  ],
  [
    "Do not disconnect the device until the update finishes.",
    "Đừng ngắt kết nối thiết bị cho đến khi bản cập nhật hoàn tất."
  ]
];
 for (const [source, expected] of added) {
  assert.equal(translateStructuredSentence(source,"English","Vietnamese")?.translation,expected,source);
  assert(preservesSubtitleFacts(source,expected),source);
 }
 for(const source of ["The switch controls the lamp.","The router sometimes forwards multicast packets.","The temporary password expires after 12 hours unless it is renewed.","The switch is connected to the lamp.","The password expires after 12 hours and 30 minutes.","Do not disconnect the device before the update starts.","The router didn't forwarded the packet.","Do not disconnect the power cable before the update finishes."]) {
  assert.equal(translateStructuredSentence(source,"English","Vietnamese"),undefined,source);
 }
});
