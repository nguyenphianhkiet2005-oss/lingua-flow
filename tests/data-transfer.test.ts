import assert from "node:assert/strict";
import test from "node:test";
import { hasSavedSentenceAnswer, matchingSavedSentence, savedSentenceAnswer, upsertSavedSentence } from "../src/app/lib/savedSentences.ts";
import { hasVocabularyAnswer, matchesStudyVocabulary, studyPhraseOptions, upsertStudyVocabulary, usableWordSuggestion, vocabularyAnswer } from "../src/app/lib/savedVocabulary.ts";
import { lookupStudyGlossary } from "../src/app/lib/studyGlossary.ts";
import type { VocabularyItem } from "../src/app/lib/demoData.ts";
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
  const answer = { ...base,id:"b",translation:" Kính thiên văn sử dụng một tấm gương. ",translationOrigin:"learner" as const,sourceCueId:"cue-1" };
  const updated = upsertSavedSentence([base],answer);
  assert.equal(updated.length,1);
  assert.equal(updated[0].id,"a");
  assert.equal(updated[0].sourceCueId,"cue-1");
  assert.equal(updated[0].reviewCount,3);
  assert.equal(updated[0].translation,"Kính thiên văn sử dụng một tấm gương.");
  assert.equal(updated[0].translationOrigin,"learner");
  assert(hasSavedSentenceAnswer(updated[0]));
  assert.equal(upsertSavedSentence(updated,{...answer,id:"other",sourceCueId:"cue-2"}).length,2);
  assert(matchingSavedSentence(base,{...answer,sourceCueId:"cue-2"},["cue-1","cue-2"]));
  assert.equal(upsertSavedSentence([base],{...answer,sourceCueId:"cue-2"},["cue-1","cue-2"])[0].id,"a");
  const differentPair = {...answer,targetLanguage:"French",id:"c"};
  assert(!matchingSavedSentence(base,differentPair));
  assert.equal(upsertSavedSentence(updated,differentPair).length,2);
  assert.equal(base.translation,"Translation unavailable in local-only mode.");
});

test("word meaning filters legacy placeholders without deleting records", () => {
  const placeholder = "Candidate noun: local engine found the term in the selected sentence; a dictionary definition is not bundled.";
  assert.equal(vocabularyAnswer({translation: placeholder}), "");
  assert(!hasVocabularyAnswer({translation:""}));
  assert(hasVocabularyAnswer({translation:"tường lửa"}));
  assert(!usableWordSuggestion("Kính kính kính kính"));
  assert(!usableWordSuggestion(" ".repeat(4)));
  assert(usableWordSuggestion("lưu lượng mạng"));
});

test("word and phrase identities retain context, pair and review history", () => {
  const item: VocabularyItem = {id:"bank1",word:"bank",translation:"bờ",meaning:"bờ",pronunciation:"",partOfSpeech:"Từ",example:"We sat by the river bank.",exampleTranslation:"",source:"Fixture",language:"English",targetLanguage:"Vietnamese",difficulty:"Intermediate",dateSaved:"2026-12-18T00:00:00Z",lessonId:"lesson1",sourceCueId:"cue1",reviewState:{status:"learning",dueAt:"2026-12-19T00:00:00Z",reviewCount:2,intervalDays:1,easeFactor:2.5} as VocabularyItem["reviewState"]};
  const edit = {...item,id:"new",translation:"bờ sông",translationOrigin:"learner" as const};
  assert(matchesStudyVocabulary(item,edit));
  const changed = upsertStudyVocabulary([item],edit);
  assert.equal(changed[0].id,"bank1");
  assert.equal(changed[0].translation,"bờ sông");
  assert.deepEqual(changed[0].reviewState,item.reviewState);
  assert.equal(upsertStudyVocabulary(changed,{...edit,id:"bank2",example:"The bank approved the loan.",sourceCueId:"cue2",translation:"ngân hàng"}).length,2);
  assert.equal(upsertStudyVocabulary(changed,{...edit,id:"bank3",targetLanguage:"French"}).length,2);
  assert.deepEqual(parseDataImport({app:"linguaflow",version:1,data:{vocabulary:changed,history:[],settings:{}}}).data.vocabulary,changed);
});

test("phrase choices use exact contiguous source words and never cross punctuation", () => {
  const options = studyPhraseOptions("The firewall blocks unauthorized network traffic.", "network");
  assert(options.includes("network traffic"));
  assert(options.includes("unauthorized network traffic"));
  assert(!options.includes("firewall network"));
  assert(!studyPhraseOptions("We saw a bank, then left.", "bank").includes("bank, then"));
  assert(studyPhraseOptions("The Bank is open.", "bank").includes("The Bank"));
});

test("the small original glossary distinguishes bank contexts and gates by pair", () => {
  assert.equal(lookupStudyGlossary("bank","We sat by the river bank.","English","Vietnamese")?.meaning,"bờ sông");
  assert.equal(lookupStudyGlossary("bank","The bank approved the loan.","English","Vietnamese")?.meaning,"ngân hàng");
  assert.equal(lookupStudyGlossary("bank","The bank approved a loan near the river.","English","Vietnamese"),undefined);
  assert.equal(lookupStudyGlossary("bank","The bank.","English","Vietnamese"),undefined);
  assert.equal(lookupStudyGlossary("network traffic","The firewall blocks unauthorized network traffic.","English","Vietnamese")?.meaning,"lưu lượng mạng");
  assert.equal(lookupStudyGlossary("network traffic","The firewall blocks unauthorized network traffic.","English","French"),undefined);
});
