import assert from "node:assert/strict";
import test from "node:test";
import { createDataExport, parseDataImport } from "../src/app/lib/dataTransfer.ts";

test("round-trips saved sentences in a versioned export", () => {
  const sentence = {
    id: "sentence-1",
    sourceText: "A useful sentence.",
    translation: "Một câu hữu ích.",
    source: "Imported subtitle",
    language: "English",
    targetLanguage: "Vietnamese",
    savedAt: "2026-12-09T00:00:00.000Z",
  };
  const payload = createDataExport([], [], [], [sentence], [], {
    name: "Guest",
    email: "",
    nativeLanguage: "Vietnamese",
    learningLanguage: "English",
    interfaceLanguage: "English",
    sourceLanguage: "English",
    targetLanguage: "English",
    explanationLanguage: "Vietnamese",
    subtitleMode: "Both",
    subtitlePosition: "Bottom",
    originalSubtitleSize: 24,
    translationSubtitleSize: 18,
    theme: "Light",
    playbackSpeed: 1,
    notifications: true,
  });
  assert.deepEqual(parseDataImport(payload).data.savedSentences, [sentence]);
});

test("rejects exports from another application", () => {
  assert.throws(() => parseDataImport({ app: "other", version: 1, data: {} }), /supported LinguaFlow export/);
});
