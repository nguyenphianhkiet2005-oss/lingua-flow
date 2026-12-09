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
  assert.equal(result.capabilities?.grammar, "unavailable");
  assert.equal(result.vocabulary.some((item) => item.term === "hello"), true);
  assert.equal(result.questions[0]?.choices[0], "Hello from subtitles.");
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

  assert.equal(result.questions[0]?.choices[0], "Choose a sentence.");
  assert.equal(result.vocabulary.some((item) => item.example.includes("Choose a sentence.")), true);
  assert.equal(result.vocabulary.some((item) => item.example.includes("Every great journey")), false);
});
