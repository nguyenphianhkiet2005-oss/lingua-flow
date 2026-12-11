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
