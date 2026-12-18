import assert from "node:assert/strict";
import test from "node:test";
import { createLocalTutorResponse } from "../src/lib/ai/local-tutor.ts";

test("local analysis uses the selected sentence and lesson context", () => {
  const result = createLocalTutorResponse({
    lessonId: "lesson-real",
    sentenceId: "cue-1",
    sentence: "Hello from subtitles.",
    surroundingTranscript: ["Before this.", "Hello from subtitles.", "After this."],
    sourceLanguage: "English",
    targetLanguage: "Vietnamese",
    explanationLanguage: "Vietnamese",
  });

  assert.equal(result.mode, "local-deterministic");
  assert.equal(result.capabilities?.vocabulary, "supported");
  assert.equal(result.capabilities?.grammar, "supported");
  assert.equal(result.vocabulary.some((item) => item.term === "hello"), true);
  assert.match(result.questions[0]?.question ?? "", /____ from subtitles/);
  assert.equal(result.questions[0].choices[result.questions[0].correctAnswer], "Hello");
  assert.match(result.translation, /Vietnamese/);
});

test("local analysis never substitutes demo sentence content", () => {
  const result = createLocalTutorResponse({
    sentence: "Choose a sentence.",
    surroundingTranscript: ["Choose a sentence."],
    sourceLanguage: "English",
    targetLanguage: "Japanese",
    explanationLanguage: "English",
  });

  assert.match(result.questions[0]?.question ?? "", /____ a sentence/);
  assert.equal(result.questions[0].choices[result.questions[0].correctAnswer], "Choose");
  assert.equal(result.vocabulary.some((item) => item.example.includes("Choose a sentence.")), true);
  assert.equal(result.vocabulary.some((item) => item.example.includes("Every great journey")), false);
});

test("English rule engine identifies supported grammar patterns without sentence-specific fixtures", () => {
  const cases = [
    ["I should have studied harder.", "modal perfect"],
    ["If I had known, I would have helped you.", "third conditional"],
    ["The book was written by a famous author.", "passive voice"],
    ["She has been working here for three years.", "present perfect progressive"],
    ["I am looking forward to meeting you.", "look forward to + gerund"],
  ] as const;

  for (const [sentence, expectedPattern] of cases) {
    const result = createLocalTutorResponse({
      sentence,
      surroundingTranscript: [sentence],
      sourceLanguage: "English",
      targetLanguage: "Vietnamese",
      explanationLanguage: "Vietnamese",
    });
    assert.equal(result.capabilities?.grammar, "supported");
    assert.match(result.grammar[0]?.structure ?? "", new RegExp(expectedPattern.replace("+", "\\+"), "i"));
    assert.notEqual(result.grammar[0]?.explanation, "Grammar analysis unavailable");
  }
});

test("unsupported source languages remain explicit instead of using English rules", () => {
  const result = createLocalTutorResponse({
    sentence: "Bonjour tout le monde.",
    surroundingTranscript: ["Bonjour tout le monde."],
    sourceLanguage: "French",
    targetLanguage: "Vietnamese",
    explanationLanguage: "Vietnamese",
  });

  assert.equal(result.capabilities?.grammar, "unavailable");
  assert.match(result.grammar[0]?.structure ?? "", /Unsupported source language/);
  assert.match(result.warnings?.join(" ") ?? "", /English-only/);
});

function lesson(sentence: string, explanationLanguage = "Vietnamese", sourceLanguage = "English") {
  return createLocalTutorResponse({ sentence, surroundingTranscript: [sentence], sourceLanguage, targetLanguage: "Vietnamese", explanationLanguage });
}

test("Vietnamese grammar uses actual cues and original bilingual examples", () => {
  for (const [sentence, pattern, evidence, example] of [
    ["The telescope uses a mirror.", "simple present", "The telescope uses", "Cảm biến đo nhiệt độ."],
    ["The train leaves at 7:15, not 7:50.", "contrastive negation", "at 7:15, not 7:50", "Xe buýt rời bến lúc 8:10, không phải 8:30."],
    ["The server does not store passwords.", "do/does/did", "does not store", "Máy chủ không lưu mật khẩu."],
    ["The firewall blocks unauthorized network traffic.", "simple present", "The firewall blocks", "Cảm biến đo nhiệt độ."],
    ["The parcel weighs 2.5 kilograms, not 25.", "contrastive negation", "2.5 kilograms, not 25", "Xe buýt rời bến lúc 8:10, không phải 8:30."],
  ]) {
    const result = lesson(sentence);
    const rule = result.grammar.find(item => item.structure.includes(pattern));
    assert.ok(rule, pattern);
    assert.equal(rule.evidence, evidence);
    assert.ok(sentence.includes(rule.evidence!));
    assert.equal(rule.exampleTranslation, example);
    assert.ok(result.questions.length > 1);
    assert.ok(result.questions.slice(1).every(question => question.choices.length === 3 && question.choices[question.correctAnswer]));
  }
});

test("unknown grammar is not invented and adjectival be + ed is not asserted passive", () => {
  for (const sentence of ["Yesterday.", "The child is tired.", "Because the network failed.", "The blue sky."]) {
    const result = lesson(sentence);
    assert.equal(result.grammar[0].evidence, undefined, sentence);
    assert.match(result.grammar[0].explanation, /chưa nhận diện/);
    assert.equal(result.grammar[0].example, "");
  }
  assert.equal(lesson("Because the network failed.").structure.subject, "Chưa xác định đáng tin cậy.");
  assert.equal(lesson("The telescope uses a mirror.").structure.subject, "The telescope");
  assert.equal(lesson("The telescope uses a mirror.").structure.predicate, "uses a mirror");
  assert.equal(lesson("The telescope uses a mirror.").structure.objects, "Chưa xác định đáng tin cậy.");
});

test("rule quiz tests the observed grammar, and explanation language stays independent", () => {
  const sentence = "The server doesn't store passwords.";
  const vi = lesson(sentence);
  const question = vi.questions[1];
  assert.equal(question.choices[question.correctAnswer], "Dạng nguyên mẫu");
  assert.match(question.explanation, /phủ định/);
  assert.equal(vi.grammar[0].evidence, "doesn't store");
  const en = lesson(sentence, "English");
  assert.equal(en.questions[1].choices[en.questions[1].correctAnswer], "It takes its base form");
  assert.equal(en.grammar[0].exampleTranslation, "");
  const fr = lesson("Le serveur ne stocke pas.", "Vietnamese", "French");
  assert.equal(fr.capabilities?.grammar, "unavailable");
  assert.equal(fr.questions.length, 1);
  assert.equal(fr.grammar[0].evidence, undefined);
});
