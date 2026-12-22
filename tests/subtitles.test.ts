import assert from "node:assert/strict";
import test from "node:test";
import { buildCompleteSentenceContext, buildStudySentenceContext, parseSubtitleFileName, parseSubtitleText, serializeSubtitleCues } from "../src/lib/media/subtitles.ts";
import { validateLanguageRoles } from "../src/lib/domain/validation.ts";
import { parseNativeTranscript } from "../src/lib/media/native-transcript.ts";
import { buildLessonOverview, pickOverviewCues } from "../src/lib/media/lesson-overview.ts";

test("video overview covers the beginning, middle and end with original cue timing", () => {
  const { cues } = parseNativeTranscript({ content: [
    { text: "[background music]", offset: 0, duration: 1000 },
    { text: "The telescope studies the moon.", offset: 1000, duration: 2000 },
    { text: "Its mirror collects the light.", offset: 31000, duration: 2000 },
    { text: "The telescope sends images to Earth.", offset: 61000, duration: 2000 },
  ] });
  assert.deepEqual(pickOverviewCues(cues, ["telescope"]).map((cue) => cue.startMs), [1000, 31000, 61000]);
  assert.deepEqual(pickOverviewCues(cues.slice(0, 1), []), []);
});
import { buildLessonPractice } from "../src/lib/media/lesson-practice.ts";

test("practice uses distinct terms from real transcript sentences", () => {
  const { cues } = parseNativeTranscript({ content: [
    { text: "The telescope uses a small mirror.", offset: 1000, duration: 1000 },
    { text: "The telescope mirror collects light.", offset: 2000, duration: 1000 },
  ] });
  const questions = buildLessonPractice(cues, ["telescope", "mirror", "absent"]);
  assert.deepEqual(questions.map(({ term, question }) => [term, question]), [
    ["telescope", "The ____ uses a small mirror."],
    ["mirror", "The telescope ____ collects light."],
  ]);
  assert.equal(questions[1].cue.startMs, 2000);
});

test("lesson overview draws its keywords and excerpt from prepared speech cues", () => {
  const { cues } = parseNativeTranscript({ content: [
    { text: "[music]", offset: 0, duration: 1000 },
    { text: "A telescope uses a mirror.", offset: 1000, duration: 2000 },
    { text: "The telescope mirror collects light.", offset: 3000, duration: 2000 },
  ] });
  assert.deepEqual(buildLessonOverview(cues, "English"), {
    keywords: ["telescope", "mirror"],
    excerpt: "A telescope uses a mirror.",
  });
  assert.deepEqual(buildLessonOverview([], "English"), { keywords: [], excerpt: "" });
});

test("normalizes eligible native transcript segments and rejects malformed timing", () => {
  const { cues, language } = parseNativeTranscript({ lang: "en", content: [
    { text: "Later", offset: 5000, duration: 1000 },
    { text: "First  sentence", offset: 900, duration: 1000 },
    { text: "Invalid", offset: 50, duration: -20 },
  ] });
  assert.equal(language, "en");
  assert.deepEqual(cues.map(({ cueIndex, startMs, endMs, normalizedText }) =>
    [cueIndex, startMs, endMs, normalizedText]), [[0, 900, 1900, "First sentence"], [1, 5000, 6000, "Later"]]);
  assert.deepEqual(parseNativeTranscript({ content: "plain text" }), { cues: [] });
});

test("parses multiline SRT cues with Unicode text", () => {
  const result = parseSubtitleText(
    "1\n00:00:01,000 --> 00:00:03,500\nXin chào\nLinguaFlow!\n\n2\n00:00:04,000 --> 00:00:05,000\nこんにちは",
    "srt",
  );
  assert.equal(result.cues.length, 2);
  assert.equal(result.cues[0].text, "Xin chào\nLinguaFlow!");
  assert.equal(result.cues[0].normalizedText, "Xin chào LinguaFlow!");
  assert.equal(result.cues[1].startMs, 4000);
});

test("preserves overlapping cues and reports the warning", () => {
  const result = parseSubtitleText(
    "1\n00:00:01,000 --> 00:00:03,000\nFirst\n\n2\n00:00:02,000 --> 00:00:04,000\nSecond",
    "srt",
  );
  assert.equal(result.cues.length, 2);
  assert.ok(result.warnings.some((warning) => warning.includes("overlaps")));
});

test("skips malformed timestamps without inventing timing", () => {
  const result = parseSubtitleText("1\n00:aa:01,000 --> 00:00:03,000\nBroken", "srt");
  assert.equal(result.cues.length, 0);
  assert.ok(result.warnings.some((warning) => warning.includes("invalid timestamp")));
});

test("parses VTT timestamps without an hour component", () => {
  const result = parseSubtitleText("WEBVTT\n\n00:01.500 --> 00:03.000\nA cue", "vtt");
  assert.equal(result.format, "vtt");
  assert.equal(result.cues[0].startMs, 1500);
  assert.equal(result.cues[0].endMs, 3000);
});

test("keeps simplified and traditional Chinese as distinct language codes", () => {
  const result = validateLanguageRoles({
    interfaceLanguage: "zh-Hans",
    nativeLanguage: "zh-Hant",
    sourceLanguage: "en",
    targetLanguage: "ja",
    explanationLanguage: "vi",
  });
  assert.equal(result.ok, true);
});

test("recognizes only supported subtitle extensions", () => {
  assert.equal(parseSubtitleFileName("lesson.SRT"), "srt");
  assert.equal(parseSubtitleFileName("lesson.vtt"), "vtt");
  assert.equal(parseSubtitleFileName("lesson.txt"), null);
});

test("serializes generated cues as valid SRT and VTT", () => {
  const cues = parseSubtitleText("1\n00:00:01,250 --> 00:00:02,500\nHello world.", "srt").cues;
  assert.equal(serializeSubtitleCues(cues, "srt"), "1\n00:00:01,250 --> 00:00:02,500\nHello world.\n");
  assert.equal(serializeSubtitleCues(cues, "vtt"), "WEBVTT\n\n00:00:01.250 --> 00:00:02.500\nHello world.\n");
});

test("joins only a complete, contiguous English sentence for study without modifying cue timing", () => {
  const { cues } = parseNativeTranscript({content:[
    {text:"The telescope", offset:1000, duration:2000},
    {text:"uses a mirror to collect light.", offset:3000, duration:2000},
    {text:"The train leaves at 7:15,", offset:6000, duration:2000},
    {text:"not at 7:50.", offset:8500, duration:2000},
    {text:"This sentence is complete.", offset:11000, duration:2000},
  ]});
  const original = JSON.stringify(cues);
  for (const index of [0,1]) assert.deepEqual(buildCompleteSentenceContext(cues,cues[index].id),{text:"The telescope uses a mirror to collect light.",cueCount:2,cueIds:[cues[0].id,cues[1].id]});
  for (const index of [2,3]) assert.deepEqual(buildCompleteSentenceContext(cues,cues[index].id),{text:"The train leaves at 7:15, not at 7:50.",cueCount:2,cueIds:[cues[2].id,cues[3].id]});
  assert.equal(buildCompleteSentenceContext(cues,cues[4].id),undefined);
  assert.equal(JSON.stringify(cues),original);
});

test("does not combine distant, overlapping, uncertain, or multi-speaker fragments", () => {
  for (const [a,b,gap] of [
    ["The telescope","uses a mirror.",1500],
    ["The telescope","uses a mirror.",-100],
    ["The telescope","The mirror is small.",0],
    ["The telescope","[music] uses a mirror.",0],
    ["The telescope","uses a mirror",0],
    ["The telescope","uses a mirror. Another sentence.",0],
    ["The telescope","- uses a mirror.",0],
  ] as const) {
    const {cues} = parseNativeTranscript({content:[{text:a,offset:0,duration:2000},{text:b,offset:2000+gap,duration:2000}]});
    assert.equal(buildCompleteSentenceContext(cues,cues[0].id),undefined,a+" / "+b);
    assert.equal(buildCompleteSentenceContext(cues,cues[1].id),undefined);
  }
});

test("extracts mixed-edge study sentence only, never modifies timing or joins partial words to timed rows",()=>{
 const {cues}=parseNativeTranscript({content:[
  {text:"The lab is ready. The microscope",offset:0,duration:2000},
  {text:"does not measure wavelengths",offset:2000,duration:2000},
  {text:"below 0.8 micrometers. The test begins.",offset:4000,duration:2000},
 ]});
 const original=JSON.stringify(cues);
 assert.equal(buildCompleteSentenceContext(cues,cues[1].id),undefined);
 assert.deepEqual(buildStudySentenceContext(cues,cues[1].id),{text:"The microscope does not measure wavelengths below 0.8 micrometers.",cueCount:3,cueIds:cues.map(c=>c.id),studyOnly:true});
 assert.equal(buildStudySentenceContext(cues,cues[0].id),undefined);
 assert.equal(buildStudySentenceContext(cues,cues[2].id),undefined);
 assert.equal(JSON.stringify(cues),original);
});
test("mixed study context abstains at gaps, uncertain speakers, estimated timing, abbreviation, and incomplete sentences",()=>{
 const fixture=(head:string,tail:string,gap=0)=>parseNativeTranscript({content:[
  {text:head,offset:0,duration:2000},
  {text:"uses a lens",offset:2000+gap,duration:2000},
  {text:tail,offset:4000+gap,duration:2000},
 ]}).cues;
 for(const [head,tail,gap] of [
  ["The lab is ready. The camera","to capture light.",1501],
  ["The lab is ready. The camera","to capture light.",-10],
  ["The lab is ready. The camera","- to capture light.",0],
  ["The lab is ready. The camera","to capture\n- light.",0],
  ["Dr. Smith","to capture light.",0],
  ["The lab is ready. The camera","to capture light",0],
 ] as const){
   const cues=fixture(head,tail,gap);
   assert.equal(buildStudySentenceContext(cues,cues[1].id),undefined,head+" / "+tail);
 }
 const cues=fixture("The lab is ready. The camera","to capture light.");
 cues[1].origin="pasted-start";
 assert.equal(buildStudySentenceContext(cues,cues[1].id),undefined);
});
test("keeps clock notation and contrasts inside a mixed sentence; leaves normal whole cue groups unchanged",()=>{
 const {cues}=parseNativeTranscript({content:[
  {text:"The schedule changed. The pump starts",offset:0,duration:2000},
  {text:"at 7:15 p.m., not 7:50 p.m.,",offset:2000,duration:2000},
  {text:"during testing. The tank is empty.",offset:4000,duration:2000},
 ]});
 assert.equal(buildStudySentenceContext(cues,cues[1].id)?.text,"The pump starts at 7:15 p.m., not 7:50 p.m., during testing.");
 const simple=parseNativeTranscript({content:[{text:"The pump",offset:0,duration:2000},{text:"starts now.",offset:2000,duration:2000}]}).cues;
 assert.deepEqual(buildStudySentenceContext(simple,simple[1].id),buildCompleteSentenceContext(simple,simple[1].id));
});
