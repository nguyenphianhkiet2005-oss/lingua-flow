"use client";

import { useRef, useState, type FormEvent } from "react";
import { BookOpen, Bookmark, Check, ClipboardCheck, Languages, ListTree, LoaderCircle, MessageCircle, TextCursorInput } from "lucide-react";
import { initialVocabulary, STORAGE_KEYS, type PracticeResult, type SavedSentence, type VocabularyItem } from "@/app/lib/demoData";
import usePersistentState from "@/app/lib/usePersistentState";
import { savedSentenceAnswer, savedSentenceOrigin } from "@/app/lib/savedSentences";
import { lookupStudyGlossary } from "@/app/lib/studyGlossary";
import { matchesStudyVocabulary, studyPhraseOptions, upsertStudyVocabulary, usableWordSuggestion, vocabularyAnswer, vocabularyOrigin } from "@/app/lib/savedVocabulary";
import {
  type AiTutorAction,
  type AiTutorRequest,
  type AiTutorResponse,
} from "@/types/ai-tutor";
import { createLocalTutorResponse } from "@/lib/ai/local-tutor";
import { ALTERNATE_TRANSLATION_PACK_ID, getLanguagePack, readLanguagePackState } from "@/lib/ai/language-packs";
import { translateAlternateSentence } from "@/lib/ai/alternate-translation";
import { sentenceRuleSuggestion, usableSavedStudyAnswer } from "@/lib/ai/sentence-translation-choice";
import { markTranslationPackDownloading, translateLocalSentence } from "@/lib/ai/local-translation";

const emptyPracticeResults: PracticeResult[] = [];
const workspaceActions: AiTutorAction[] = ["translate", "vocabulary", "grammar", "structure", "expression", "practice"];
const toolIcons = {
  translate: Languages, explain: MessageCircle, vocabulary: BookOpen, grammar: TextCursorInput,
  structure: ListTree, expression: MessageCircle, practice: ClipboardCheck,
};
const actionLabels: Record<AiTutorAction, string> = {
  translate: "Dịch",
  explain: "Giải thích",
  vocabulary: "Từ vựng",
  grammar: "Ngữ pháp",
  structure: "Cấu trúc câu",
  expression: "Cách diễn đạt",
  practice: "Luyện tập",
};

type AiTutorPanelProps = {
  sentence: string;
  sentenceContext?: { text: string; cueCount: number; studyOnly?: true };
  sentenceId?: string;
  lessonId?: string;
  surroundingTranscript?: string[];
  nearbyTranscript?: string[];
  targetLanguage: string;
  sourceLanguage: string;
  explanationLanguage?: string;
  sourceName?: string;
  sourceCueId?: string;
  sentenceSaved?: boolean;
  onSaveSentence?: () => void;
  savedSentence?: SavedSentence;
  savedContextSentence?: SavedSentence;
  onSaveTranslation?: (sourceText: string, translation: string, origin: SavedSentence["translationOrigin"]) => void;
};

export default function AiTutorPanel({ sentence, sentenceContext, sentenceId, lessonId, surroundingTranscript = [], nearbyTranscript = [], targetLanguage, sourceLanguage, explanationLanguage = targetLanguage, sourceName = "LinguaFlow lesson", sourceCueId, sentenceSaved, onSaveSentence, savedSentence, savedContextSentence, onSaveTranslation }: AiTutorPanelProps) {
  const [action, setAction] = useState<AiTutorAction>("translate");
  const [analysisContext, setAnalysisContext] = useState(false);
  const [result, setResult] = useState<AiTutorResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submittedAnswers, setSubmittedAnswers] = useState<number[]>([]);
  const [translationProgress, setTranslationProgress] = useState<number | null>(null);
  const [translationError, setTranslationError] = useState("");
  const [translationSource, setTranslationSource] = useState<{ label: string; evidence?: string }>();
  const [selectedWord, setSelectedWord] = useState("");
  const [wordAnchor, setWordAnchor] = useState("");
  const [wordError, setWordError] = useState("");
  const [translatedContext, setTranslatedContext] = useState(false);
  const [modelAnswer, setModelAnswer] = useState<{ sourceText: string; translation: string }>();
  const [editContext, setEditContext] = useState(false);
  const [alternate, setAlternate] = useState<{ source: string; translation: string; cached: boolean }>();
  const [alternateError, setAlternateError] = useState("");
  const [alternateProgress, setAlternateProgress] = useState<number | null>(null);
  const [alternateLoading, setAlternateLoading] = useState(false);
  const [chosenSuggestion, setChosenSuggestion] = useState<{ sourceText: string; translation: string; origin: "local-rule" | "local-model" }>();
  const [savedWords, setSavedWords] = usePersistentState(STORAGE_KEYS.vocabulary, initialVocabulary);
  const [, setPracticeResults] = usePersistentState<PracticeResult[]>(STORAGE_KEYS.practiceResults, emptyPracticeResults);
  const requestVersion = useRef(0);

  function generate(selectedAction: AiTutorAction, useContext = false) {
    const fullContext = !!sentenceContext && useContext && ["grammar", "structure", "practice"].includes(selectedAction);
    const analysisSentence = fullContext ? sentenceContext.text : sentence;
    setAnalysisContext(fullContext);
    const version = ++requestVersion.current;
    setAction(selectedAction);
    setSelectedWord("");
    setWordAnchor("");
    setWordError("");
    setTranslatedContext(false);
    setLoading(true);
    setError("");
    setResult(null);
    setAnswers({});
    setSubmittedAnswers([]);
    setTranslationError("");
    setTranslationSource(undefined);

    window.setTimeout(() => {
      if (version !== requestVersion.current) return;
      try {
        const request: AiTutorRequest = { lessonId, sentenceId, sentence: analysisSentence, surroundingTranscript, sourceLanguage, targetLanguage, explanationLanguage };
        setResult(createLocalTutorResponse(request));
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "The local tutor could not prepare this lesson.");
      } finally {
        if (version === requestVersion.current) setLoading(false);
      }
    }, 120);
  }

  async function installAndTranslate(word = "", useContext = false, anchor = word) {
    const pack = getLanguagePack("en-vi-optima-mt");
    if (loading || alternateLoading) return;
    if (word && lookupStudyGlossary(word, sentence, sourceLanguage, targetLanguage, nearbyTranscript)) {
      setAction("translate"); setSelectedWord(word); setWordAnchor(anchor); setWordError(""); setResult(null); setError(""); setTranslationError(""); setTranslationSource(undefined);
      return;
    }
    const fullContext = !word && useContext && !!sentenceContext;
    const original = word || (fullContext ? sentenceContext?.text ?? sentence : sentence);
    const saved = fullContext ? savedContextSentence : savedSentence;
    const savedText = !word ? usableSavedStudyAnswer(saved, original, sourceLanguage, targetLanguage) : undefined;
    const rule = !word ? sentenceRuleSuggestion(original, sourceLanguage, targetLanguage, fullContext ? [] : nearbyTranscript) : undefined;
    const request: AiTutorRequest = { lessonId, sentenceId, sentence: original, surroundingTranscript, sourceLanguage, targetLanguage, explanationLanguage };

    setAction("translate");
    setSelectedWord(word);
    setWordAnchor(anchor);
    setWordError("");
    setError("");
    setTranslatedContext(fullContext);
    if (!word) setEditContext(fullContext);
    setResult(null);
    setTranslationError("");
    setTranslationSource(undefined);

    // Same priority as the subtitle view: a usable exact saved answer, then
    // a bounded, fact-checked rule, then optional local model inference.
    if (!word && (savedText || rule)) {
      const next = createLocalTutorResponse(request);
      const translation = savedText ?? rule!.translation;
      setModelAnswer(undefined);
      setChosenSuggestion(savedText ? undefined : { sourceText: original, translation, origin: "local-rule" });
      const label = savedText && saved ? `Bản dịch đã lưu · ${savedSentenceOrigin(saved)}${saved.translationOrigin === "learner" ? " · chưa xác minh" : ""}` : rule?.kind === "contextual" ? "Bản dịch theo ngữ cảnh gần · chưa xác minh" : "Bản dịch theo cấu trúc · chưa xác minh";
      setTranslationSource({ label, evidence: savedText ? undefined : rule?.evidence });
      setResult({ ...next, translation, provider: "LinguaFlow · local", capabilities: { ...next.capabilities, translate: "supported" }, warnings: ["Bản dịch chưa được xác minh độc lập."] });
      return;
    }

    if (!pack || sourceLanguage !== pack.sourceLanguage || targetLanguage !== pack.targetLanguage) {
      if (!word) {
        const next = createLocalTutorResponse(request);
        setResult({ ...next, translation: `Cặp ${sourceLanguage} → ${targetLanguage} chưa có dịch tự động. Bạn vẫn có thể nhập và lưu bản dịch.` });
        return;
      }
      setTranslationError("Cặp ngôn ngữ này chưa có gói dịch từ tự động. Bạn vẫn có thể lưu nghĩa do mình nhập.");
      return;
    }
    setLoading(true);
    try {
      const state = await readLanguagePackState(pack.packId).catch(() => undefined);
      if (state?.status !== "ready") {
        if (!window.confirm(`Tải gói dịch Anh–Việt khoảng ${pack.requiredDownloadMiB.toFixed(0)} MiB để dịch trên thiết bị?`)) return;
        setTranslationProgress(0);
        await markTranslationPackDownloading(0);
      }
      const translated = await translateLocalSentence({
        sentence: original,
        sourceLanguage,
        targetLanguage,
        onProgress: (progress) => {
          if (progress.status === "progress" && typeof progress.progress === "number") setTranslationProgress(progress.progress);
          if (progress.status === "progress_total" && typeof progress.progress === "number") setTranslationProgress(progress.progress);
        },
      });
      if (word && !usableWordSuggestion(translated.translation)) {
        setTranslationError("Gợi ý từ mô hình bị lặp hoặc không hợp lệ. Hãy thử cụm từ liền kề hoặc tự nhập nghĩa.");
        return;
      }
      if (!word) {
        // A previous blocked answer is preserved on disk; the successful
        // replacement is only a suggestion until explicitly saved.
        setChosenSuggestion(saved && savedSentenceAnswer(saved) ? { sourceText: original, translation: translated.translation, origin: "local-model" } : undefined);
        setModelAnswer({ sourceText: original, translation: translated.translation });
        setTranslationSource({ label: "Gợi ý mô hình OptimaMT · chưa xác minh" });
      }
      const next = createLocalTutorResponse(request);
      setResult({ ...next, translation: translated.translation, provider: `Transformers.js · OptimaMT/en-vi · ${translated.runtime}`, capabilities: { ...next.capabilities, translate: "supported" }, warnings: [translated.cached ? "Translation loaded from the local cache." : "Translation ran locally. No sentence data was sent to an inference service."] });
    } catch (error) {
      setTranslationError(error instanceof Error ? error.message : "The local translation pack could not be loaded.");
    } finally {
      setTranslationProgress(null);
      setLoading(false);
    }
  }

  function submitAnswer(event: FormEvent<HTMLFormElement>, questionIndex: number) {
    event.preventDefault();
    if (answers[questionIndex] === undefined || submittedAnswers.includes(questionIndex) || !result?.questions[questionIndex]) return;
    setSubmittedAnswers((current) => [...current, questionIndex]);
    const selectedAnswer = answers[questionIndex];
    const question = result.questions[questionIndex];
    setPracticeResults((current) => [...current, {
      id: crypto.randomUUID(),
      sentence: analysisContext && sentenceContext ? sentenceContext.text : sentence,
      questionIndex,
      question: question.question, selectedAnswerText: question.choices[selectedAnswer],
      correctAnswerText: question.choices[question.correctAnswer],
      lessonId, sourceLanguage, explanationLanguage,
      selectedAnswer,
      correctAnswer: question.correctAnswer,
      isCorrect: selectedAnswer === question.correctAnswer,
      answeredAt: new Date().toISOString(),
    }]);
  }

  const wordIdentity = { word: selectedWord, language: sourceLanguage, targetLanguage, lessonId, sourceCueId, example: sentence };
  const savedWord = selectedWord ? savedWords.find(item => matchesStudyVocabulary(item, wordIdentity)) : undefined;
  const savedWordAnswer = savedWord ? vocabularyAnswer(savedWord) : "";
  const glossarySuggestion = selectedWord ? lookupStudyGlossary(selectedWord, sentence, sourceLanguage, targetLanguage, nearbyTranscript) : undefined;
  const modelWordSuggestion = selectedWord && result?.capabilities?.translate === "supported" && usableWordSuggestion(result.translation) ? result.translation : "";
  const wordSuggestion = glossarySuggestion?.meaning ?? modelWordSuggestion;
  const phraseOptions = studyPhraseOptions(sentence, wordAnchor);

  function saveSelectedVocabulary(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedWord || loading) return;
    const answer = String(new FormData(event.currentTarget).get("meaning") ?? "").trim();
    if (!answer || answer.length > 1000 || !vocabularyAnswer({ translation: answer })) { setWordError("Hãy nhập nghĩa thực tế của từ hoặc cụm từ."); return; }
    const origin = answer === savedWordAnswer && savedWord?.translationOrigin ? savedWord.translationOrigin : answer === wordSuggestion ? (glossarySuggestion ? "glossary" : "local-model") : "learner";
    const item: VocabularyItem = {
      ...wordIdentity,
      id: crypto.randomUUID(), translation: answer, translationOrigin: origin,
      pronunciation: "Not added", partOfSpeech: "Từ/cụm từ trong phụ đề",
      meaning: answer, exampleTranslation: savedSentence ? savedSentenceAnswer(savedSentence) : "",
      source: sourceName, difficulty: "Intermediate", dateSaved: new Date().toISOString(),
    };
    setSavedWords(current => upsertStudyVocabulary(current, item));
    setWordError("");
  }

  const actionResult = result;
  const editSource = editContext && sentenceContext ? sentenceContext.text : sentence;
  const editSaved = editContext && sentenceContext ? savedContextSentence : savedSentence;
  const savedAnswer = editSaved ? savedSentenceAnswer(editSaved) : "";
  const currentSuggestion = chosenSuggestion?.sourceText === editSource ? chosenSuggestion.translation : modelAnswer?.sourceText === editSource ? modelAnswer.translation : "";
  const initialAnswer = chosenSuggestion?.sourceText === editSource ? currentSuggestion : savedAnswer || currentSuggestion;
  const alternatePack = getLanguagePack(ALTERNATE_TRANSLATION_PACK_ID);
  const canCompare = alternatePack?.sourceLanguage === sourceLanguage && alternatePack?.targetLanguage === targetLanguage;
  const alternateForSource = alternate?.source === editSource ? alternate : undefined;
  const ruleSuggestion = sentenceRuleSuggestion(editSource, sourceLanguage, targetLanguage, editContext ? [] : nearbyTranscript);
  const contextualRule = ruleSuggestion?.kind === "contextual" ? ruleSuggestion : undefined;
  const completeSuggestion = sentenceContext ? sentenceRuleSuggestion(sentenceContext.text, sourceLanguage, targetLanguage)?.translation : undefined;
  const unusableSaved = !!savedAnswer && !usableSavedStudyAnswer(editSaved, editSource, sourceLanguage, targetLanguage);

  async function compareTranslation() {
    if (!alternatePack || !canCompare || loading || alternateLoading) return;
    const source = editSource;
    setAlternateError("");
    setAlternateLoading(true);
    try {
      const state = await readLanguagePackState(alternatePack.packId).catch(() => undefined);
      if (state?.status !== "ready" && !window.confirm(`Tải gói M2M100 khoảng ${alternatePack.requiredDownloadMiB} MiB trên thiết bị? Gói này dùng nhiều RAM hơn, không gửi câu đến dịch vụ AI, và vẫn có thể dịch sai.`)) return;
      setAlternate(undefined);
      const result = await translateAlternateSentence(source, (progress) => {
        if (progress.status === "progress_total" && typeof progress.progress === "number") setAlternateProgress(progress.progress);
      });
      setAlternate({ source, ...result });
    } catch (error) {
      setAlternateError(error instanceof Error ? error.message : "Không thể dịch đối chiếu. Hãy dùng gói nhẹ hoặc tự chỉnh bản dịch.");
    } finally {
      setAlternateProgress(null);
      setAlternateLoading(false);
    }
  }

  function saveEditedAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const answer = String(new FormData(event.currentTarget).get("answer") ?? "").trim();
    if (!answer || answer.length > 4000) return;
    const origin = answer === savedAnswer && editSaved?.translationOrigin ? editSaved.translationOrigin
      : answer === currentSuggestion ? (chosenSuggestion?.sourceText === editSource ? chosenSuggestion.origin : "local-model") : "learner";
    onSaveTranslation?.(editSource, answer, origin);
    setChosenSuggestion(undefined);
  }

  return (
    <section className="ai-tutor" aria-labelledby="ai-tutor-title">
      <div className="ai-tutor-heading">
        <h2 id="ai-tutor-title">Học từng câu</h2>
        {onSaveSentence && <button type="button" className="study-save" aria-pressed={sentenceSaved}
          onClick={onSaveSentence}>
          {sentenceSaved ? <Check size={16} aria-hidden="true" /> : <Bookmark size={16} aria-hidden="true" />}
          {sentenceSaved ? "Đã lưu" : "Lưu câu"}
        </button>}
      </div>
      <blockquote className="ai-tutor-sentence">
        {sentence.split(/(\p{L}[\p{L}\p{M}]*(?:['’][\p{L}\p{M}]+)*)/u).map((part, index) =>
          index % 2 === 0 ? part : (
            <button key={`${index}-${part}`} className="study-word" type="button" disabled={loading || alternateLoading}
              aria-label={`Dịch từ ${part}`} aria-pressed={wordAnchor === part}
              onClick={() => void installAndTranslate(part)}>{part}</button>
          )
        )}
      </blockquote>
      <p className="ai-tutor-hint">Bấm vào từ để xem nghĩa, mở rộng thành cụm từ hoặc chọn công cụ học cả câu.</p>
      {sentenceContext && (
        <section className="tutor-result-card" aria-label="Ngữ cảnh câu đầy đủ">
          <strong>Câu ghép từ {sentenceContext.cueCount} đoạn phụ đề</strong>
          {sentenceContext.studyOnly && <p className="settings-help">Câu đầy đủ chỉ dùng để học và ôn tập; chứa một phần của đoạn liền kề, không thay thế phụ đề theo mốc thời gian.</p>}
          <p lang="en">{sentenceContext.text}</p>
          {completeSuggestion && <button type="button" className="secondary-button" disabled={loading || alternateLoading} onClick={() => {
            setEditContext(true);
            setChosenSuggestion({ sourceText: sentenceContext.text, translation: completeSuggestion, origin: "local-rule" });
          }}>Dùng gợi ý câu đầy đủ</button>}
          <button type="button" className="secondary-button" disabled={loading || alternateLoading} onClick={() => void installAndTranslate("", true)}>Dịch câu đầy đủ</button>
          <button type="button" className="text-button" disabled={loading || alternateLoading} onClick={() => void installAndTranslate()}>Dịch riêng đoạn này</button>
        </section>
      )}
      <div className="ai-action-grid" role="group" aria-label="Công cụ học câu">
        {workspaceActions.map((item) => {
          const Icon = toolIcons[item];
          return (
          <button
            key={item}
            className={action === item ? "active" : ""}
            type="button"
            disabled={loading || alternateLoading}
            aria-pressed={action === item}
            onClick={() => item === "translate" ? void installAndTranslate("", !!sentenceContext) : generate(item, analysisContext)}
          >
            <Icon size={19} aria-hidden="true" />
            <span>{actionLabels[item]}</span>
          </button>
          );
        })}
      </div>
      {sentenceContext && ["grammar", "structure", "practice"].includes(action) && (
        <label className="sentence-answer-select">Phân tích
          <select aria-label="Phân tích" value={analysisContext ? "context" : "cue"} disabled={loading || alternateLoading} onChange={event => generate(action, event.target.value === "context")}>
            <option value="cue">Đoạn đã chọn</option>
            <option value="context">Câu đầy đủ</option>
          </select>
        </label>
      )}
      {error && <p className="ai-tutor-error" role="alert">{error}</p>}
      {translationError && !actionResult && <p className="ai-tutor-error" role="alert">{translationError}</p>}
      {loading ? (
        <div className="ai-tutor-loading" role="status">
          <LoaderCircle size={18} className="ai-spinner" />
          <span>Đang chuẩn bị: {actionLabels[action].toLowerCase()}…</span>
        </div>
      ) : actionResult ? (
        <div className="ai-tutor-result" aria-live="polite">
          {action === "translate" && (
            <section className="tutor-result-card">
              <strong>{selectedWord ? `Nghĩa gợi ý của “${selectedWord}”` : translatedContext ? `Bản dịch câu đầy đủ · ${targetLanguage}` : `Bản dịch đoạn đã chọn · ${targetLanguage}`}</strong>
              <p className="tutor-translation" lang={targetLanguage === "Vietnamese" ? "vi" : undefined}>{actionResult.translation}</p>
              {!selectedWord && translationSource && <p className="settings-help">{translationSource.label}{translationSource.evidence && <> · Dựa vào đoạn liền kề: <span lang="en">{translationSource.evidence}</span></>}</p>}
              {selectedWord && <p className="settings-help">Gợi ý từ riêng lẻ, chưa xác minh theo ngữ cảnh. Hãy đối chiếu câu gốc.</p>}
              {actionResult.capabilities?.translate !== "supported" && sourceLanguage === "English" && targetLanguage === "Vietnamese" && (
                <button type="button" className="secondary-button" onClick={() => void installAndTranslate()}>{translationProgress === null ? "Install translation pack · 109.53 MiB" : `Downloading translation pack · ${Math.round(translationProgress)}%`}</button>
              )}
              {translationError && <p className="ai-tutor-error" role="alert">{translationError}</p>}
            </section>
          )}
          {action === "explain" && (
            <div className="tutor-result-stack">
              {[
                ["Ý nghĩa", actionResult.explanation.meaning],
                ["Hàm ý của người nói", actionResult.explanation.intent],
                ["Cách dùng tự nhiên", actionResult.explanation.usage],
              ].map(([title, text]) => (
                <section className="tutor-result-card" key={title}>
                  <strong>{title}</strong><p>{text}</p>
                </section>
              ))}
            </div>
          )}
          {action === "vocabulary" && (
            <div className="tutor-result-stack">
              {actionResult.vocabulary.length === 0 && <p>Chưa trích được từ vựng trong câu này. Hãy chọn một câu tiếng Anh đầy đủ.</p>}
              {actionResult.vocabulary.map((item) => {
                return (
                  <article className="tutor-result-card" key={`${item.term}-${item.kind}`}>
                    <div className="tutor-item-heading">
                      <div><strong>{item.term}</strong><span>{item.kind} · gợi ý phân loại</span></div>
                      <button type="button" onClick={() => void installAndTranslate(item.term)} aria-label={`Dịch và lưu ${item.term}`}><BookOpen size={14} /> Dịch và lưu</button>
                    </div>
                    <p className="settings-help">Chọn để xem gợi ý dịch hoặc tự nhập nghĩa; chưa có định nghĩa từ điển.</p>
                    <p className="tutor-example"><em>{item.example}</em></p>
                  </article>
                );
              })}
            </div>
          )}
          {action === "grammar" && (
            <section className="tutor-result-stack" aria-label="Phân tích ngữ pháp">
              <p className="settings-help">Quy tắc tiếng Anh giới hạn, không phải phân tích AI toàn diện. {explanationLanguage !== "English" && explanationLanguage !== "Vietnamese" && "Chưa hỗ trợ giải thích ngữ pháp bằng ngôn ngữ đã chọn; dùng tiếng Anh."}</p>
              {analysisContext && sentenceContext && <p lang="en">{sentenceContext.text}</p>}
              {actionResult.grammar.map((item) => (
                <section className="tutor-result-card" key={item.structure}>
                  <strong>{item.structure}</strong>
                  <p>{item.explanation}</p>
                  <p>{item.whyHere} {item.evidence && <strong lang="en">{item.evidence}</strong>}</p>
                  {item.example && <p className="tutor-example"><b>Ví dụ:</b> <em lang="en">{item.example}</em>{item.exampleTranslation && <><br /><span lang="vi">{item.exampleTranslation}</span></>}</p>}
                </section>
              ))}
              {actionResult.grammar.some(item => item.evidence) && <button type="button" className="secondary-button" onClick={() => generate("practice", analysisContext)}>Luyện mẫu ngữ pháp này</button>}
            </section>
          )}
          {action === "structure" && (
            <div className="tutor-result-stack">
              {[
                ["Chủ ngữ (gợi ý)", actionResult.structure.subject],
                ["Vị ngữ (gợi ý)", actionResult.structure.predicate],
                ["Tân ngữ", actionResult.structure.objects],
                ["Mệnh đề", actionResult.structure.clauses],
                ["Giới hạn phân tích", actionResult.structure.explanation],
              ].map(([title, text]) => <section className="tutor-result-card" key={title}><strong>{title}</strong><p>{text}</p></section>)}
            </div>
          )}
          {action === "expression" && (
            <div className="tutor-result-stack">
              <section className="tutor-result-card"><strong>{actionResult.expression.expression}</strong><p>{actionResult.expression.explanation}</p><p><b>Tone:</b> {actionResult.expression.tone}</p><p><b>Register:</b> {actionResult.expression.register}</p></section>
            </div>
          )}
          {action === "practice" && (
            <div className="tutor-result-stack">
              {analysisContext && sentenceContext && <p lang="en">{sentenceContext.text}</p>}
              {actionResult.questions.length === 0 && <p>Câu này quá ngắn để tạo bài điền từ. Hãy chọn câu khác.</p>}
              {actionResult.questions.map((item, index) => {
                const submitted = submittedAnswers.includes(index);
                const isCorrect = answers[index] === item.correctAnswer;
                return (
                  <form className="tutor-question" key={`${index}-${item.question}`} onSubmit={(event) => submitAnswer(event, index)}>
                    <fieldset disabled={submitted}>
                      <legend>{index + 1}. {item.question}</legend>
                      {item.choices.map((choice, choiceIndex) => (
                        <label key={choice}>
                          <input
                            type="radio"
                            name={`ai-question-${index}`}
                            checked={answers[index] === choiceIndex}
                            onChange={() => setAnswers((current) => ({ ...current, [index]: choiceIndex }))}
                          />
                          {choice}
                        </label>
                      ))}
                    </fieldset>
                    {!submitted ? (
                      <button className="tutor-check-answer" type="submit" disabled={answers[index] === undefined}>Kiểm tra đáp án</button>
                    ) : (
                      <p className={isCorrect ? "tutor-feedback correct" : "tutor-feedback incorrect"} role="status">
                        {isCorrect ? "Chính xác!" : `Chưa đúng. Đáp án: ${item.choices[item.correctAnswer]}.`} {item.explanation}
                      </p>
                    )}
                  </form>
                );
              })}
            </div>
          )}
        </div>
      ) : !selectedWord ? (
        <p className="ai-tutor-hint">Chọn công cụ để học đoạn phụ đề này ngay tại đây.</p>
      ) : null}
      {selectedWord && <section className="tutor-result-card" aria-label="Lưu từ vựng theo ngữ cảnh">
        <strong>Học và lưu từ/cụm từ</strong>
        {phraseOptions.length > 1 && <label className="sentence-answer-select">Chọn cụm từ trong câu
          <select value={selectedWord} disabled={loading || alternateLoading} onChange={event => void installAndTranslate(event.target.value, false, wordAnchor)}>
            {phraseOptions.map(phrase => <option key={phrase} value={phrase}>{phrase}</option>)}
          </select>
        </label>}
        <p><strong lang={sourceLanguage === "English" ? "en" : undefined}>{selectedWord}</strong> · {sourceLanguage} → {targetLanguage}</p>
        <p className="tutor-example"><em>{sentence}</em></p>
        {glossarySuggestion && <div><strong>Gợi ý thuật ngữ Anh–Việt</strong><p lang="vi">{glossarySuggestion.meaning}</p><p>{glossarySuggestion.note}</p>{glossarySuggestion.evidence && <p className="settings-help">Dựa vào đoạn liền kề: {glossarySuggestion.evidence}</p>}<p className="settings-help">Từ bảng thuật ngữ nhỏ do LinguaFlow biên soạn, không phải kết quả AI hoặc từ điển toàn diện.</p></div>}
        <form className="sentence-answer-form" key={selectedWord + "|" + (savedWordAnswer || wordSuggestion)} onSubmit={saveSelectedVocabulary}>
          <label>Nghĩa bạn muốn lưu
            <textarea name="meaning" defaultValue={savedWordAnswer || wordSuggestion} required maxLength={1000} rows={2} placeholder="Nhập hoặc chỉnh nghĩa theo câu gốc" />
          </label>
          <button type="submit" className="secondary-button" disabled={loading || alternateLoading}>Lưu từ vựng</button>
        </form>
        {wordError && <p role="alert" className="ai-tutor-error">{wordError}</p>}
        {savedWord && <p role="status">{vocabularyOrigin(savedWord)} · đã lưu trên thiết bị.</p>}
        <p className="settings-help">Cùng từ nhưng khác câu hoặc cặp ngôn ngữ được lưu riêng để ôn đúng ngữ cảnh.</p>
      </section>}
      {onSaveTranslation && sentence && (
        <section className="tutor-result-card" aria-label="Lưu bản dịch để ôn tập">
          <strong>Lưu hoặc chỉnh bản dịch để ôn tập</strong>
          {sentenceContext && <label className="sentence-answer-select">Lưu cho
            <select value={editContext ? "context" : "cue"} disabled={alternateLoading} onChange={(event) => { setEditContext(event.target.value === "context"); setAlternateError(""); }}>
              <option value="cue">Đoạn đã chọn</option>
              <option value="context">Câu đầy đủ</option>
            </select>
          </label>}
          <p lang={sourceLanguage === "English" ? "en" : undefined}>{editSource}</p>
          {ruleSuggestion && <div className="tutor-comparison" aria-label={contextualRule ? "Dịch theo ngữ cảnh gần" : "Dịch theo cấu trúc"}>
            <strong>{contextualRule ? "Bản dịch theo ngữ cảnh gần" : "Bản dịch theo cấu trúc"}</strong>
            {contextualRule && <p className="settings-help">Dựa vào đoạn liền kề: {contextualRule.evidence}</p>}
            <p lang="vi">{ruleSuggestion.translation}</p>
            <p className="settings-help">Quy tắc câu và thuật ngữ do LinguaFlow biên soạn cho phạm vi hẹp. Không tải mô hình, không phải bản dịch đã xác minh.</p>
            <button type="button" className="secondary-button" disabled={loading || alternateLoading} onClick={() => setChosenSuggestion({ sourceText: editSource, translation: ruleSuggestion.translation, origin: "local-rule" })}>{contextualRule ? "Dùng bản dịch ngữ cảnh" : "Dùng bản dịch cấu trúc"}</button>
            {chosenSuggestion?.sourceText === editSource && chosenSuggestion.origin === "local-rule" && <button type="button" className="text-button" onClick={() => setChosenSuggestion(undefined)}>Quay lại bản dịch trước</button>}
          </div>}
          {canCompare && <div className="tutor-comparison" aria-label="Dịch đối chiếu">
            <button type="button" className="secondary-button" disabled={loading || alternateLoading} onClick={() => void compareTranslation()}>
              {alternateForSource ? "Dịch đối chiếu lại" : "Thử bản dịch M2M100"}
            </button>
            <p className="settings-help">Gói đối chiếu tùy chọn (~619 MiB). Có thể cải thiện một số thuật ngữ, nhưng cả hai mô hình đều có thể sai.</p>
            {alternateLoading && <p role="status">{alternateProgress === null ? "Đang chuẩn bị mô hình đối chiếu…" : `Đang tải mô hình: ${Math.round(alternateProgress)}%`}</p>}
            {alternateError && <p className="ai-tutor-error" role="alert">{alternateError}</p>}
            {alternateForSource && <div aria-live="polite">
              {modelAnswer?.sourceText === editSource && <p><strong>OptimaMT (gợi ý):</strong> {modelAnswer.translation}</p>}
              <p><strong>M2M100 (gợi ý):</strong> <span lang="vi">{alternateForSource.translation}</span></p>
              <button type="button" className="secondary-button" onClick={() => setChosenSuggestion({ sourceText: editSource, translation: alternateForSource.translation, origin: "local-model" })}>Dùng bản dịch M2M100</button>
              {chosenSuggestion?.sourceText === editSource && chosenSuggestion.origin === "local-model" && <button type="button" className="secondary-button" onClick={() => setChosenSuggestion(undefined)}>Quay lại bản dịch trước</button>}
            </div>}
          </div>}
          <form className="sentence-answer-form" onSubmit={saveEditedAnswer} key={`${editSource}-${initialAnswer}`}>
            <label>Bản dịch bạn muốn lưu
              <textarea name="answer" defaultValue={initialAnswer} required maxLength={4000} rows={3} placeholder="Nhập hoặc chỉnh bản dịch theo ngữ cảnh" />
            </label>
            <button type="submit" className="secondary-button" disabled={loading || alternateLoading}>Lưu bản dịch</button>
          </form>
          {editSaved?.translationOrigin === "local-model" && ruleSuggestion && savedAnswer && savedAnswer !== ruleSuggestion.translation && <p className="settings-help">Bản dịch mô hình đã lưu khác gợi ý trên. So sánh hai bản và chỉ lưu bản sửa nếu cần.</p>}
          {unusableSaved && <p className="settings-help">Bản dịch đã lưu chưa đủ điều kiện dùng làm gợi ý tự động. Nội dung cũ vẫn được giữ; kiểm tra và chỉ lưu bản sửa nếu bạn muốn.</p>}
          {editSaved && <p role="status">{savedSentenceOrigin(editSaved)} · đã lưu trên thiết bị.</p>}
          <p className="settings-help">Bản dịch tự động là gợi ý, có thể sai nghĩa hoặc thuật ngữ. Bạn có thể sửa trước khi lưu.</p>
        </section>
      )}
    </section>
  );
}
