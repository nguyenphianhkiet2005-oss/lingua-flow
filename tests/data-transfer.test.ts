import assert from "node:assert/strict";
import test from "node:test";
import { hasSavedSentenceAnswer, matchingSavedSentence, savedSentenceAnswer, upsertSavedSentence } from "../src/app/lib/savedSentences.ts";
import { createDataExport, parseDataImport } from "../src/app/lib/dataTransfer.ts";

test("round-trips saved sentences in a versioned export", () => {
  const sentence = {
    id: "sentence-1",
    sourceText: "A useful sentence.",
    translation: "Một câu hữu ích.",
    translationOrigin: "learner" as const,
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

test("saved sentence correction preserves identity, review evidence and language pair", () => {
  const base = { id:"a", lessonId:"lesson-1", sourceText:"The telescope uses a mirror.", translation:"Translation unavailable in local-only mode.", source:"Imported lesson",language:"English",targetLanguage:"Vietnamese",savedAt:"2026-12-09T00:00:00.000Z",sourceCueId:"cue-1",reviewCount:3 };
  assert.equal(savedSentenceAnswer(base),"");
  assert(!hasSavedSentenceAnswer(base));
  const answer = { ...base,id:"b",translation:" Kính thiên văn sử dụng một tấm gương. ",translationOrigin:"learner" as const,sourceCueId:"cue-2" };
  const updated = upsertSavedSentence([base],answer);
  assert.equal(updated.length,1);
  assert.equal(updated[0].id,"a");
  assert.equal(updated[0].sourceCueId,"cue-1");
  assert.equal(updated[0].reviewCount,3);
  assert.equal(updated[0].translation,"Kính thiên văn sử dụng một tấm gương.");
  assert.equal(updated[0].translationOrigin,"learner");
  assert(hasSavedSentenceAnswer(updated[0]));
  const differentPair = {...answer,targetLanguage:"French",id:"c"};
  assert(!matchingSavedSentence(base,differentPair));
  assert.equal(upsertSavedSentence(updated,differentPair).length,2);
  assert.equal(base.translation,"Translation unavailable in local-only mode.");
});
