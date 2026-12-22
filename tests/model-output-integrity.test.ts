import test from "node:test";
import assert from "node:assert/strict";
import { modelSemanticWarning } from "../src/lib/ai/local-translation.ts";
import { checkAlternateTranslation } from "../src/lib/ai/alternate-translation.ts";
import { usableSavedStudyAnswer } from "../src/lib/ai/sentence-translation-choice.ts";
import type { SavedSentence } from "../src/app/lib/demoData.ts";

test("isolated uppercase labels are not guessed translations or counted as bilingual copies", () => {
  for(const [source,target] of [["OTES","Comment"],["OTES","OTES"],["HVAC.","Điều hòa"],["NTP","Thời gian"]]) {
    assert.match(modelSemanticWarning(source,target) ?? "", /Nhãn viết hoa/);
    assert.throws(()=>checkAlternateTranslation(source,target),/Nhãn viết hoa/);
  }
  assert.equal(modelSemanticWarning("The DNS server is ready.","Máy chủ DNS đã sẵn sàng."),undefined);
  assert.equal(modelSemanticWarning("Hello!","Xin chào!"),undefined);
});

test("detects repeated decoding loops, not ordinary emphasis or source repetitions", () => {
  for (const [source,target] of [
    ["hold heat and then later release them and this tells us a lot about the","Giữ và sau đó sau đó sau đó sau đó giải phóng chúng"],
    ["surface structure as well as the composition. So combined these two","Vì vậy, vì vậy, vì vậy, các hợp lý cộng cộng cộng cộng cộng cộng"],
    ["The lamp is ready.","Đèn đã sáng, đã sáng, đã sáng, đã sáng."],
    ["surface structure as well as the composition. So combined these two","Vì vậy, vì vậy, vì vậy, các hợp hợp lý hai"],
    ["The system works.","Hệ thống chạy tốt, chạy tốt, chạy tốt, chạy tốt."]
  ]) {
    assert.match(modelSemanticWarning(source,target) ?? "", /lặp từ/);
    assert.throws(()=>checkAlternateTranslation(source,target),/lặp từ/);
  }
  assert.equal(modelSemanticWarning("Wait, wait, wait, wait!","Chờ, chờ, chờ, chờ!"),undefined);
  assert.equal(modelSemanticWarning("Very very cold.","Rất rất lạnh."),undefined);
  assert.equal(modelSemanticWarning("Go away, go away, go away!","Đi đi, đi đi, đi đi!"),undefined);
  assert.equal(modelSemanticWarning("The device is ready.","Thiết bị đã sẵn sàng."),undefined);
});

test("old model answers are rejected on read but learners can still annotate a label", () => {
  const saved:SavedSentence={id:"s",sourceText:"OTES",language:"English",targetLanguage:"Vietnamese",source:"fixture",savedAt:"2026-12-21",translation:"Comment",translationOrigin:"local-model"};
  assert.equal(usableSavedStudyAnswer(saved,"OTES","English","Vietnamese"),undefined);
  assert.equal(usableSavedStudyAnswer({...saved,translation:"OTES (máy quang phổ phát xạ nhiệt)",translationOrigin:"learner"},"OTES","English","Vietnamese"),"OTES (máy quang phổ phát xạ nhiệt)");
});
