import assert from "node:assert/strict";
import test from "node:test";
import { correctKnownTranslation, preservesSubtitleFacts } from "../src/lib/ai/local-translation.ts";
import { LANGUAGE_PACKS, detectLanguagePackRuntime, getLanguagePack } from "../src/lib/ai/language-packs.ts";

test("registry exposes the verified English-Vietnamese pack without downloading it", () => {
  const pack = getLanguagePack("en-vi-optima-mt");
  assert.ok(pack);
  assert.equal(pack.modelId, "OptimaMT/en-vi");
  assert.equal(pack.license, "CC-BY-4.0");
  assert.equal(pack.status, "not-installed");
  assert.equal(pack.requiredDownloadMiB, 109.530159);
  assert.equal(pack.requiredFiles.some((file) => file.path.includes("encoder_model_quantized")), true);
  assert.equal(LANGUAGE_PACKS.length, 1);
});

test("runtime detection has a WASM-safe fallback", () => {
  assert.equal(detectLanguagePackRuntime(), "wasm");
});

test("corrects the recorded telescope output and preserves a valid alternative", () => {
  const source = "The telescope uses a mirror.";
  assert.equal(correctKnownTranslation(source, "Kính thiên văn trong gương."), "Kính thiên văn sử dụng một tấm gương.");
  assert.equal(correctKnownTranslation(source, "Kính thiên văn dùng gương."), "Kính thiên văn dùng gương.");
});

test("rejects the recorded incorrect train schedule and accepts the reference", () => {
  const source = "The train leaves at 7:15, not 7:50.";
  assert.equal(preservesSubtitleFacts(source, "Tàu khởi hành lúc 7:15, không phải là 1 giờ 50."), false);
  assert.equal(preservesSubtitleFacts(source, "Tàu khởi hành lúc 7:15, chứ không khởi hành lúc 7:50."), true);
  assert.equal(preservesSubtitleFacts(source, "Tàu khởi hành lúc 7:15 hoặc 7:50."), false);
});

test("checks negated quantities while accepting Vietnamese decimal notation", () => {
  const source = "The package weighs 2.5 kilograms, not 25.";
  assert.equal(preservesSubtitleFacts(source, "Gói tin này là gói phân bón, không phải 25."), false);
  assert.equal(preservesSubtitleFacts(source, "Kiện hàng nặng 2,5 kg, không phải 25 kg."), true);
  assert.equal(preservesSubtitleFacts(source, "Kiện hàng nặng 2,5 kg hoặc 25 kg."), false);
});

test("accepts recorded contextual text without numeric constraints", () => {
  assert.equal(preservesSubtitleFacts("The doors will not open until the train stops.", "Cửa sẽ không mở cho đến khi tàu dừng lại."), true);
  assert.equal(preservesSubtitleFacts("We sat on the river bank and watched the boats.", "Chúng tôi ngồi trên bờ sông và ngắm thuyền."), true);
});

test("preserves percentage values and units in Vietnamese subtitles", () => {
  const source = "The discount rose from 5 percent to 10 percent.";
  assert.equal(preservesSubtitleFacts(source, "Mức giảm giá tăng từ 5% lên 10 phần trăm."), true);
  assert.equal(preservesSubtitleFacts(source, "Mức giảm giá tăng từ 5 lên 10."), false);
  assert.equal(preservesSubtitleFacts(source, "Mức giảm giá tăng từ 10% lên 5%."), false);
  assert.equal(preservesSubtitleFacts("The rate was minus 2.5%.", "Tỷ lệ là âm 2,5 phần trăm."), true);
  assert.equal(preservesSubtitleFacts("The rate was minus 2.5%.", "Tỷ lệ là 2,5 phần trăm."), false);
});

test("distinguishes percentage points from relative percentages", () => {
  const source = "The rate rose by 5 percentage points, from 10% to 15%.";
  assert.equal(preservesSubtitleFacts(source, "Tỷ lệ tăng 5 điểm phần trăm, từ 10% lên 15%."), true);
  assert.equal(preservesSubtitleFacts(source, "Tỷ lệ tăng 5%, từ 10% lên 15%."), false);
  assert.equal(preservesSubtitleFacts("The rate rose by 5 percent.", "Tỷ lệ tăng 5 điểm phần trăm."), false);
});

test("retains the rejected percentage in an explicit correction", () => {
  const source = "The discount is 5%, not 10%.";
  assert.equal(preservesSubtitleFacts(source, "Mức giảm giá là 5%, không phải 10%."), true);
  assert.equal(preservesSubtitleFacts(source, "Mức giảm giá là 5% hoặc 10%."), false);
});

test("repairs only the recorded schedule mistranslation", () => {
  const source = "The train leaves at 7:15, not 7:50.";
  const raw = "Tàu khởi hành lúc 7:15, không phải là 1 giờ 50.";
  const revised = correctKnownTranslation(source, raw);
  assert.equal(revised, "Tàu khởi hành lúc 7:15, không phải 7:50.");
  assert.equal(preservesSubtitleFacts(source, revised), true);
  assert.equal(correctKnownTranslation("The train leaves at 7:15, not 1:50.", raw), raw);
});
