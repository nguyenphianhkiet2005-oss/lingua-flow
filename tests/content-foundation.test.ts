import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createContext, runInContext } from "node:vm";
import { assessDualMastery, createDualMasteryPrototypeLesson } from "../src/lib/content/dual-mastery.ts";
import { getPublishedLessons, validateLessonForPublication } from "../src/lib/content/copyright-guard.ts";
import { createContentRegistry, publishReviewedLesson } from "../src/lib/content/registry.ts";
import { mergeProgressAfterConfirmation, previewProgressSync } from "../src/lib/content/sync-boundary.ts";
import { academyCourses, comingSoonCurricula, getAllDraftLessons, getCourseIdForLesson, getLessonForCourse, getPublicCourses, learningSystems } from "../src/lib/academy/catalog.ts";
import { countCuratedExercises, countCuratedVocabulary, curatedLessonContent, curatedLessonIds } from "../src/lib/academy/lesson-content.ts";
import { dailyNewsDrafts, getPublishedNews, validateNewsDraftForPublication } from "../src/lib/news/daily-news.ts";
import { applyLocalReviewDecision, inspectLessonForReview } from "../src/lib/content/review-workflow.ts";
import { diagnosticQuestions, scoreDiagnostic } from "../src/lib/learning/diagnostic.ts";
import { createLessonAttempt, recordAttemptAnswer, submitLessonAttempt, submitUnifiedAttempt } from "../src/lib/academy/attempts.ts";
import { validateCatalogContent } from "../src/lib/academy/validate-content.ts";

test("prototype lesson keeps language and subject objectives separate", () => {
  const lesson = createDualMasteryPrototypeLesson();
  assert.equal(lesson.reviewStatus, "pending_review");
  assert.equal(lesson.languageObjectives.length, 1);
  assert.equal(lesson.subjectObjectives.length, 1);
  assert.equal(validateLessonForPublication(lesson).publishable, false);
  assert.deepEqual(getPublishedLessons([lesson]), []);
});

test("content JSON Schema is valid JSON and declares the publication contract", () => {
  const schema = JSON.parse(fs.readFileSync("docs/schemas/content-model.schema.json", "utf8")) as { required: string[]; $defs: Record<string, unknown> };
  assert.ok(schema.required.includes("contentPassport"));
  assert.ok(schema.required.includes("sourceReferences"));
  assert.ok(schema.$defs.contentPassport);
  assert.ok(schema.$defs.exercise);
});

test("Dual Mastery assessment derives separate scores from actual answers", () => {
  const lesson = createDualMasteryPrototypeLesson();
  const result = assessDualMastery(lesson, [
    { exerciseId: "lang-ex-001", answer: "Able to be replaced naturally" },
    { exerciseId: "subject-ex-001", answer: "It stops all weather changes" },
  ]);
  assert.deepEqual(result.language, { correct: 1, attempted: 1, score: 100, evidence: result.language.evidence });
  assert.equal(result.subject.correct, 0);
  assert.equal(result.subject.attempted, 1);
  assert.equal(result.subject.score, 0);
  assert.deepEqual(result.answeredExerciseIds, ["lang-ex-001", "subject-ex-001"]);
});

test("Copyright Guard requires approved rights and human review", () => {
  const prototype = createDualMasteryPrototypeLesson();
  const approved = {
    ...prototype,
    reviewStatus: "approved" as const,
    contentPassport: {
      ...prototype.contentPassport,
      status: "approved" as const,
      reviewerId: "maintainer-1",
      reviewedAt: "2026-12-10T12:00:00.000Z",
      rightsGranted: "Original content owned by LinguaFlow contributors.",
    },
  };
  assert.equal(validateLessonForPublication(approved).publishable, true);
  assert.deepEqual(getPublishedLessons([prototype, approved]).map((lesson) => lesson.id), [approved.id]);
});

test("AI-generated suggestions cannot pass the publication gate", () => {
  const prototype = createDualMasteryPrototypeLesson();
  const aiSuggested = {
    ...prototype,
    reviewStatus: "approved" as const,
    contentPassport: {
      ...prototype.contentPassport,
      status: "approved" as const,
      reviewerId: "maintainer-1",
      reviewedAt: "2026-12-10T12:00:00.000Z",
      aiGeneratedSuggestion: true,
    },
  };
  const result = validateLessonForPublication(aiSuggested);
  assert.equal(result.publishable, false);
  assert.match(result.errors.join(" "), /AI-generated suggestions/);
});

test("content registry keeps drafts out and publishes only reviewed lessons", () => {
  const prototype = createDualMasteryPrototypeLesson();
  const reviewed = { ...prototype, reviewStatus: "approved" as const, contentPassport: { ...prototype.contentPassport, status: "approved" as const, reviewerId: "reviewer", reviewedAt: "2026-12-10T12:00:00.000Z" } };
  assert.equal(createContentRegistry([prototype])[0]?.gate.publishable, false);
  const published = publishReviewedLesson(reviewed);
  assert.equal(published.gate.publishable, true);
});

test("local review workflow blocks approval when publication requirements are missing", () => {
  const prototype = createDualMasteryPrototypeLesson();
  const lesson = { ...prototype, contentPassport: { ...prototype.contentPassport, rightsGranted: "" } };
  assert.equal(inspectLessonForReview(lesson).publishable, false);
  assert.throws(() => applyLocalReviewDecision(lesson, {
    lessonId: lesson.id,
    previousStatus: lesson.reviewStatus,
    decision: "approved",
    reviewerId: "maintainer",
    reviewContext: "founder_preview",
    notes: "Attempted before rights review.",
    reviewedAt: new Date().toISOString(),
  }), /cannot be approved/);
});

test("local review workflow applies a valid explicit approval after metadata is complete", () => {
  const lesson = createDualMasteryPrototypeLesson();
  const reviewable = { ...lesson, contentPassport: { ...lesson.contentPassport, rightsGranted: "Original content owned by LinguaFlow contributors." } };
  const result = applyLocalReviewDecision(reviewable, { lessonId: reviewable.id, previousStatus: "pending_review", decision: "approved", reviewerId: "maintainer", reviewContext: "founder_preview", notes: "Human review confirmed original rights and objectives.", reviewedAt: "2026-12-10T12:00:00.000Z" });
  assert.equal(result.reviewStatus, "approved");
});

test("local review workflow rejects stale and invalid transitions", () => {
  const lesson = createDualMasteryPrototypeLesson();
  const base = { lessonId: lesson.id, previousStatus: lesson.reviewStatus, reviewerId: "maintainer", reviewContext: "founder_preview" as const, notes: "Reviewed.", reviewedAt: "2026-12-10T12:00:00.000Z" };
  assert.throws(() => applyLocalReviewDecision(lesson, { ...base, decision: "pending_review" }), /Invalid review transition/);
  assert.throws(() => applyLocalReviewDecision(lesson, { ...base, previousStatus: "rejected", decision: "rejected" }), /stale/);
});

test("diagnostic assessment reports observed evidence without claiming certification", () => {
  const result = scoreDiagnostic(Object.fromEntries(diagnosticQuestions.filter((question) => question.answer).map((question) => [question.id, question.answer as string])));
  assert.equal(result.suggestedLearningLevel, "C2");
  assert.equal(result.confidence, "moderate");
  assert.equal(result.answered, 14);
});

test("diagnostic answer positions are distributed and answer values remain valid", () => {
  const answeredQuestions = diagnosticQuestions.filter((question) => question.answer);
  const positions = answeredQuestions.map((question) => question.choices.indexOf(question.answer as string));
  assert.ok(answeredQuestions.every((question, index) => positions[index] >= 0 && positions[index] < question.choices.length));
  assert.ok(new Set(positions).size >= 2);
});

test("diagnostic does not promote a learner past the first failed evidence level", () => {
  const answers = Object.fromEntries(diagnosticQuestions.filter((question) => question.answer).map((question) => [question.id, question.level === "A0" ? question.answer as string : question.choices[1] ?? "invalid"]));
  const result = scoreDiagnostic(answers);
  assert.equal(result.suggestedLearningLevel, "A0");
  assert.deepEqual(result.weakSkills.length > 0, true);
});

test("diagnostic keeps all-wrong, blank, invalid, and inconsistent evidence conservative", () => {
  const allWrong = Object.fromEntries(diagnosticQuestions.filter((question) => question.answer).map((question) => [question.id, "not an answer"]));
  const result = scoreDiagnostic({ ...allWrong, "unknown-question": "unexpected" });
  assert.equal(result.suggestedLearningLevel, undefined);
  assert.equal(result.correct, 0);
  assert.deepEqual(result.invalidAnswerIds, ["unknown-question"]);
  assert.equal(result.confidence, "limited");
  assert.equal(scoreDiagnostic({}).suggestedLearningLevel, undefined);
});

test("diagnostic does not assign A0 or a CEFR level to an untested learner", () => {
  const result = scoreDiagnostic({});
  assert.equal(result.suggestedLearningLevel, undefined);
  assert.equal(result.confidence, "insufficient");
  assert.equal(result.answered, 0);
});

test("PWA shell is production-only and excludes user data from the cache", () => {
  const manifest = JSON.parse(fs.readFileSync("public/manifest.webmanifest", "utf8")) as { start_url: string; display: string };
  const worker = fs.readFileSync("public/sw.js", "utf8");
  const policy = fs.readFileSync("public/sw-policy.js", "utf8");
  const register = fs.readFileSync("src/app/components/ServiceWorkerRegister.tsx", "utf8");
  assert.equal(manifest.start_url, "/dashboard");
  assert.equal(manifest.display, "standalone");
  assert.match(policy, /request\.method !== "GET"/);
  assert.match(policy, /credentials === "include"|authorization|cookie/i);
  assert.match(policy, /request\.mode === "navigate"\) return false/);
  assert.match(policy, /no-store|private/i);
  assert.doesNotMatch(worker, /cache\.addAll/);
  assert.match(worker, /credentials: "omit"/);
  assert.doesNotMatch(worker, /SHELL = \["\/", "\/dashboard"/);
  assert.match(worker, /isOfflineNavigation\(request\)/);
  assert.match(worker, /cache\.match\(OFFLINE_PAGE\)/);
  assert.doesNotMatch(worker, /localStorage|indexedDB|model/i);
  assert.match(register, /NODE_ENV !== "production"/);
});

test("service worker serves an offline notice and only reuses public assets", async () => {
  const origin = "https://linguaflow.example";
  const handlers = new Map<string, (event: Record<string, unknown>) => void>();
  const entries = new Map<string, Response>();
  const key = (input: string | Request) => typeof input === "string" ? new URL(input, origin).href : input.url;
  let offline = false;
  const context = createContext({
    URL, Response,
    Request: class extends Request {
      constructor(path: string, init: RequestInit) {
        super(new URL(path, origin), init);
      }
    },
    self: {
      location: { origin },
      skipWaiting: () => {},
      addEventListener: (name: string, listener: (event: Record<string, unknown>) => void) => handlers.set(name, listener),
    },
    caches: {
      open: async () => ({
        put: async (input: Request, response: Response) => { entries.set(key(input), response); },
        match: async (input: string | Request) => entries.get(key(input))?.clone(),
      }),
    },
    fetch: async (request: Request) => {
      if (offline) throw new TypeError("Network unavailable");
      return new Response(new URL(request.url).pathname === "/offline.html"
        ? fs.readFileSync("public/offline.html", "utf8")
        : "online response");
    },
    importScripts: () => runInContext(fs.readFileSync("public/sw-policy.js", "utf8"), context),
  });
  runInContext(fs.readFileSync("public/sw.js", "utf8"), context);
  function dispatch(name: string, request?: Partial<Request>) {
    let response: Promise<Response> | undefined;
    const lifetime: Promise<unknown>[] = [];
    handlers.get(name)?.({ request, waitUntil: (promise: Promise<unknown>) => lifetime.push(promise),
      respondWith: (promise: Promise<Response>) => { response = promise; } });
    return { response, done: Promise.all(lifetime) };
  }
  const navigation = (path: string): Partial<Request> => ({
    url: new URL(path, origin).href, method: "GET", mode: "navigate", credentials: "include",
  });
  await dispatch("install").done;
  const dashboard = navigation("/dashboard");
  assert.equal(await (await dispatch("fetch", dashboard).response)?.text(), "online response");
  const script = new Request(origin + "/_next/static/app.js");
  const onlineAsset = dispatch("fetch", script);
  assert.equal(await (await onlineAsset.response)?.text(), "online response");
  await onlineAsset.done;

  offline = true;
  assert.match((await (await dispatch("fetch", dashboard).response)?.text()) ?? "", /Connection unavailable/);
  assert.equal(await (await dispatch("fetch", script).response)?.text(), "online response");
  assert.equal(dispatch("fetch", navigation("/api/ai-tutor")).response, undefined);
  assert.equal(dispatch("fetch", navigation("/dashboard?access_token=example")).response, undefined);
  assert.equal(dispatch("fetch", new Request(origin + "/_next/static/app.js", { credentials: "include" })).response, undefined);
  assert.deepEqual([...entries.keys()], [origin + "/offline.html", script.url]);
  offline = false;
  assert.equal(await (await dispatch("fetch", dashboard).response)?.text(), "online response");
});

test("sync preview requires consent and confirmation before upload", () => {
  const lesson = createDualMasteryPrototypeLesson();
  const local = { learnerId: "guest", lessonId: lesson.id, startedAt: "2026-12-10T12:00:00.000Z", updatedAt: "2026-12-10T12:01:00.000Z", completedExerciseIds: ["lang-ex-001"], reviewStatuses: {}, masteryEvidence: [] };
  const remote = { ...local, updatedAt: "2026-12-10T12:02:00.000Z", completedExerciseIds: ["subject-ex-001"] };
  assert.equal(previewProgressSync(local, remote, "not_granted").uploadAllowed, false);
  const merged = mergeProgressAfterConfirmation(local, remote);
  assert.deepEqual(merged.completedExerciseIds.sort(), ["lang-ex-001", "subject-ex-001"]);
});

test("academy exposes the expanded General English catalog and explicit learning systems", () => {
  const general = academyCourses.find((course) => course.id === "general-english");
  assert.deepEqual(general?.levelRange, ["A0", "A1", "A2", "B1", "B2", "C1", "C2"]);
  assert.equal(general?.status, "available");
  const byLevel = new Map(general?.units.map((unit) => [unit.id.slice(-2).toUpperCase(), unit.lessons.length]));
  assert.equal(byLevel.get("A0"), 5);
  assert.equal(byLevel.get("A1"), 5);
  assert.equal(byLevel.get("A2"), 5);
  assert.ok((general?.units.reduce((count, unit) => count + unit.lessons.length, 0) ?? 0) >= 23);
  assert.deepEqual(learningSystems.map((system) => system.id), ["general_english", "professional_english", "world_knowledge", "daily_news"]);
});

test("every draft lesson resolves through its catalog course relationship", () => {
  const lessons = getAllDraftLessons();
  assert.ok(lessons.length >= 30);
  for (const lesson of lessons) {
    const courseId = getCourseIdForLesson(lesson.id);
    assert.ok(courseId, `missing course for ${lesson.id}`);
    assert.equal(getLessonForCourse(courseId as string, lesson.id)?.id, lesson.id);
  }
  assert.equal(getLessonForCourse("general-english", "draft-computer-systems"), undefined);
});

test("priority curriculum uses independent curated lesson content", () => {
  assert.ok(curatedLessonIds().length >= 30);
  assert.equal(countCuratedVocabulary(), curatedLessonIds().length * 8);
  assert.equal(countCuratedExercises(), curatedLessonIds().length * 8);
  for (const [id, content] of Object.entries(curatedLessonContent)) {
    assert.ok(content.vocabularyEntries.length >= 8 && content.vocabularyEntries.length <= 12, `${id} vocabulary range`);
    assert.equal(content.exercises.length, 8, `${id} custom exercise count`);
    assert.equal(new Set(content.exercises.map((exercise) => exercise.prompt)).size, 8, `${id} duplicate prompts`);
    assert.ok(content.grammarNotes && content.sentenceStructure && content.realWorldApplication, `${id} structured fields`);
  }
  assert.equal(getAllDraftLessons().filter((lesson) => curatedLessonIds().includes(lesson.id.replace(/^draft-/, ""))).length, curatedLessonIds().length);
  assert.equal(getAllDraftLessons().filter((lesson) => lesson.subject === "General English").every((lesson) => lesson.subjectObjectives.length === 0), true);
  assert.equal(getPublicCourses().length, 0);
});

test("unfinished curricula and news never masquerade as available content", () => {
  assert.ok(comingSoonCurricula.includes("Healthcare"));
  assert.equal(getAllDraftLessons().every((lesson) => lesson.contentPassport.status === "pending_review"), true);
  assert.equal(dailyNewsDrafts[0]?.status, "pending_review");
  assert.deepEqual(getPublishedNews(), []);
});

test("Daily News publication requires complete rights, level content, and quizzes", () => {
  const draft = { ...dailyNewsDrafts[0], status: "approved" as const, sourceUrl: "https://example.com/story", eventDate: "2026-12-10", updatedAt: "2026-12-10" };
  const result = validateNewsDraftForPublication(draft);
  assert.equal(result.publishable, false);
  assert.match(result.errors.join(" "), /rights|level-specific|Vietnamese|quiz/i);
});

test("Daily News feed excludes historical drafts and rejects impossible dates", () => {
  const story = dailyNewsDrafts.find((item) => item.id === "new-jersey-earthquake-2024-04-05");
  assert.ok(story?.rights);
  const reviewed = {
    ...story,
    status: "approved" as const,
    reviewerId: "fixture-reviewer",
    reviewedAt: "2026-12-10",
    rights: { ...story.rights, verifiedBy: "fixture-reviewer" },
  };
  const invalidDate = { ...reviewed, eventDate: "2024-04-31" };
  assert.deepEqual(getPublishedNews([story, reviewed, invalidDate]), [reviewed]);
  assert.match(validateNewsDraftForPublication(invalidDate).errors.join(" "), /calendar dates/);
});

test("lesson attempts preserve history and reject incomplete submission", () => {
  const lesson = createDualMasteryPrototypeLesson();
  const first = createLessonAttempt("attempt-1");
  const partial = recordAttemptAnswer(first, lesson.exercises[0], lesson.exercises[0].answer, lesson.exercises.length);
  assert.equal(partial.status, "in_progress");
  assert.throws(() => submitLessonAttempt(partial, lesson.exercises), /incomplete/);
  const complete = lesson.exercises.reduce((attempt, exercise) => recordAttemptAnswer(attempt, exercise, exercise.answer, lesson.exercises.length), partial);
  const submitted = submitLessonAttempt(complete, lesson.exercises);
  const retry = createLessonAttempt("attempt-2");
  assert.equal(submitted.status, "submitted");
  assert.equal(retry.status, "in_progress");
  assert.notEqual(submitted.id, retry.id);
});

test("assessment reports objective evidence and honest not-assessed state", () => {
  const lesson = createDualMasteryPrototypeLesson();
  const blank = assessDualMastery(lesson, []);
  assert.equal(blank.language.score, undefined);
  assert.equal(blank.confidence, "insufficient");
  assert.match(blank.warnings.join(" "), /Not assessed/);
  const result = assessDualMastery(lesson, [{ exerciseId: "lang-ex-001", answer: "Able to be replaced naturally" }]);
  assert.equal(result.language.evidence[0]?.objectiveId, "lang-vocab-001");
  assert.equal(result.subject.evidence.length, 0);
});

test("catalog validation catches broken objective and course relationships", () => {
  const lesson = createDualMasteryPrototypeLesson();
  const course = { id: "course", version: 1, title: "Course", description: "", subject: "Science", language: "English", units: [{ id: "unit", version: 1, title: "Unit", courseId: "wrong", lessons: [lesson] }], levelRange: ["A1"] as ("A1")[] };
  const result = validateCatalogContent([course], [lesson]);
  assert.equal(result.valid, false);
  assert.match(result.errors.join(" "), /Broken unit relationship/);
});


test("invalid choices cannot count toward completion or evidence", () => {
  const lesson = createDualMasteryPrototypeLesson();
  const result = assessDualMastery(lesson, [{ exerciseId: lesson.exercises[0].id, answer: "not a choice" }]);
  assert.equal(result.completion, 0);
  assert.equal(result.language.score, undefined);
  assert.deepEqual(result.answeredExerciseIds, []);
});

test("unified attempts enforce lesson identity and preserve submitted answers", () => {
  const lesson = createDualMasteryPrototypeLesson();
  const first = createLessonAttempt("scoped-attempt", lesson);
  assert.throws(() => submitUnifiedAttempt({ ...first, completion: 100 }, lesson), /incomplete/);
  assert.throws(() => submitUnifiedAttempt(first, { ...lesson, version: lesson.version + 1 }), /different lesson/);
  const complete = lesson.exercises.reduce((attempt, exercise) => recordAttemptAnswer(attempt, exercise, exercise.answer, lesson.exercises.length), first);
  const submitted = submitUnifiedAttempt(complete, lesson);
  assert.equal(submitted.assessment?.language.score, 100);
  assert.equal(submitted.assessment?.subject.score, 100);
  assert.deepEqual(recordAttemptAnswer(submitted, lesson.exercises[0], "invalid", lesson.exercises.length), submitted);
});
