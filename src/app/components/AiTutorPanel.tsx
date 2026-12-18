"use client";

import { useRef, useState, type FormEvent } from "react";
import { BookOpen, Bookmark, Check, ClipboardCheck, Languages, ListTree, LoaderCircle, MessageCircle, TextCursorInput } from "lucide-react";
import { initialVocabulary, STORAGE_KEYS, type PracticeResult, type SavedSentence, type VocabularyItem } from "@/app/lib/demoData";
import usePersistentState from "@/app/lib/usePersistentState";
import { savedSentenceAnswer, savedSentenceOrigin } from "@/app/lib/savedSentences";
import {
  type AiTutorAction,
  type AiTutorRequest,
  type AiTutorResponse,
} from "@/types/ai-tutor";
import { createLocalTutorResponse } from "@/lib/ai/local-tutor";
import { ALTERNATE_TRANSLATION_PACK_ID, getLanguagePack, readLanguagePackState } from "@/lib/ai/language-packs";
import { translateAlternateSentence } from "@/lib/ai/alternate-translation";
import { markTranslationPackDownloading, translateLocalSentence } from "@/lib/ai/local-translation";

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
  sentenceContext?: { text: string; cueCount: number };
  sentenceId?: string;
  lessonId?: string;
  surroundingTranscript?: string[];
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

export default function AiTutorPanel({ sentence, sentenceContext, sentenceId, lessonId, surroundingTranscript = [], targetLanguage, sourceLanguage, explanationLanguage = targetLanguage, sourceName = "LinguaFlow lesson", sourceCueId, sentenceSaved, onSaveSentence, savedSentence, savedContextSentence, onSaveTranslation }: AiTutorPanelProps) {
  const [action, setAction] = useState<AiTutorAction>("translate");
  const [result, setResult] = useState<AiTutorResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submittedAnswers, setSubmittedAnswers] = useState<number[]>([]);
  const [translationProgress, setTranslationProgress] = useState<number | null>(null);
  const [translationError, setTranslationError] = useState("");
  const [selectedWord, setSelectedWord] = useState("");
  const [translatedContext, setTranslatedContext] = useState(false);
  const [modelAnswer, setModelAnswer] = useState<{ sourceText: string; translation: string }>();
  const [editContext, setEditContext] = useState(false);
  const [alternate, setAlternate] = useState<{ source: string; translation: string; cached: boolean }>();
  const [alternateError, setAlternateError] = useState("");
  const [alternateProgress, setAlternateProgress] = useState<number | null>(null);
  const [alternateLoading, setAlternateLoading] = useState(false);
  const [chosenSuggestion, setChosenSuggestion] = useState<{ sourceText: string; translation: string }>();
  const [savedWords, setSavedWords] = usePersistentState(STORAGE_KEYS.vocabulary, initialVocabulary);
  const [, setPracticeResults] = usePersistentState<PracticeResult[]>(STORAGE_KEYS.practiceResults, []);
  const requestVersion = useRef(0);

  function generate(selectedAction: AiTutorAction) {
    const version = ++requestVersion.current;
    setAction(selectedAction);
    setSelectedWord("");
    setTranslatedContext(false);
    setLoading(true);
    setError("");
    setResult(null);
    setAnswers({});
    setSubmittedAnswers([]);
    setTranslationError("");

    window.setTimeout(() => {
      if (version !== requestVersion.current) return;
      try {
        const request: AiTutorRequest = { lessonId, sentenceId, sentence, surroundingTranscript, sourceLanguage, targetLanguage, explanationLanguage };
        setResult(createLocalTutorResponse(request));
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "The local tutor could not prepare this lesson.");
      } finally {
        if (version === requestVersion.current) setLoading(false);
      }
    }, 120);
  }

  async function installAndTranslate(word = "", useContext = false) {
    const pack = getLanguagePack("en-vi-optima-mt");
    if (loading || alternateLoading) return;
    if (!pack || sourceLanguage !== pack.sourceLanguage || targetLanguage !== pack.targetLanguage) {
      generate("translate");
      return;
    }
    setAction("translate");
    setSelectedWord(word);
    setTranslatedContext(useContext && !!sentenceContext);
    if (!word) setEditContext(useContext && !!sentenceContext);
    setResult(null);
    setLoading(true);
    setTranslationError("");
    try {
      const state = await readLanguagePackState(pack.packId).catch(() => undefined);
      if (state?.status !== "ready") {
        if (!window.confirm(`Tải gói dịch Anh–Việt khoảng ${pack.requiredDownloadMiB.toFixed(0)} MiB để dịch trên thiết bị?`)) return;
        setTranslationProgress(0);
        await markTranslationPackDownloading(0);
      }
      const translated = await translateLocalSentence({
        sentence: word || (useContext ? sentenceContext?.text : undefined) || sentence,
        sourceLanguage,
        targetLanguage,
        onProgress: (progress) => {
          if (progress.status === "progress" && typeof progress.progress === "number") setTranslationProgress(progress.progress);
          if (progress.status === "progress_total" && typeof progress.progress === "number") setTranslationProgress(progress.progress);
        },
      });
      if (!word) { setChosenSuggestion(undefined); setModelAnswer({ sourceText: (useContext ? sentenceContext?.text : undefined) || sentence, translation: translated.translation }); }
      const next = createLocalTutorResponse({ lessonId, sentenceId, sentence, surroundingTranscript, sourceLanguage, targetLanguage, explanationLanguage });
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
    if (answers[questionIndex] === undefined) return;
    setSubmittedAnswers((current) => [...current, questionIndex]);
    const selectedAnswer = answers[questionIndex];
    const question = result?.questions[questionIndex];
    setPracticeResults((current) => [...current, {
      id: "practice-" + Date.now() + "-" + questionIndex,
      sentence,
      questionIndex,
      selectedAnswer,
      correctAnswer: question?.correctAnswer ?? -1,
      isCorrect: selectedAnswer === question?.correctAnswer,
      answeredAt: new Date().toISOString(),
    }]);
  }

  function saveVocabulary(item: AiTutorResponse["vocabulary"][number], id: string) {
    if (savedWords.some((word) => word.word.toLowerCase() === item.term.toLowerCase())) return;
    const word: VocabularyItem = {
      id,
      word: item.term,
      translation: item.meaning,
      pronunciation: "Not added",
      partOfSpeech: item.kind,
      meaning: item.meaning,
      example: item.example,
      exampleTranslation: item.exampleTranslation,
      source: sourceName,
      language: sourceLanguage,
      difficulty: "Intermediate",
      dateSaved: "Today",
      lessonId,
      sourceCueId,
    };
    setSavedWords((current) => [word, ...current]);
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
      : answer === currentSuggestion ? "local-model" : "learner";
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
              aria-label={`Dịch từ ${part}`} aria-pressed={selectedWord === part}
              onClick={() => void installAndTranslate(part)}>{part}</button>
          )
        )}
      </blockquote>
      <p className="ai-tutor-hint">Bấm vào từ để xem nghĩa, hoặc chọn công cụ để học cả câu.</p>
      {sentenceContext && (
        <section className="tutor-result-card" aria-label="Ngữ cảnh câu đầy đủ">
          <strong>Câu ghép từ {sentenceContext.cueCount} đoạn phụ đề</strong>
          <p lang="en">{sentenceContext.text}</p>
          <button type="button" className="secondary-button" disabled={loading || alternateLoading} onClick={() => void installAndTranslate("", true)}>Dịch câu đầy đủ</button>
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
            onClick={() => item === "translate" ? void installAndTranslate() : generate(item)}
          >
            <Icon size={19} aria-hidden="true" />
            <span>{actionLabels[item]}</span>
          </button>
          );
        })}
      </div>
      {error && <p className="ai-tutor-error" role="alert">{error}</p>}
      {translationError && !actionResult && <p className="ai-tutor-error" role="alert">{translationError}</p>}
      {loading ? (
        <div className="ai-tutor-loading" role="status">
          <LoaderCircle size={18} className="ai-spinner" />
          <span>Preparing your {actionLabels[action].toLowerCase()} lesson…</span>
        </div>
      ) : actionResult ? (
        <div className="ai-tutor-result" aria-live="polite">
          {action === "translate" && (
            <section className="tutor-result-card">
              <strong>{selectedWord ? `Nghĩa gợi ý của “${selectedWord}”` : translatedContext ? `Bản dịch câu đầy đủ · ${targetLanguage}` : `Bản dịch đoạn đã chọn · ${targetLanguage}`}</strong>
              <p className="tutor-translation" lang={targetLanguage === "Vietnamese" ? "vi" : undefined}>{actionResult.translation}</p>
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
                const isSaved = savedWords.some((word) => word.word.toLowerCase() === item.term.toLowerCase());
                return (
                  <article className="tutor-result-card" key={`${item.term}-${item.kind}`}>
                    <div className="tutor-item-heading">
                      <div><strong>{item.term}</strong><span>{item.kind}</span></div>
                      <button type="button" onClick={() => saveVocabulary(item, crypto.randomUUID())} disabled={isSaved} aria-label={`${isSaved ? "Saved" : "Save"} ${item.term}`}>
                        {isSaved ? <Check size={14} /> : <Bookmark size={14} />}
                        {isSaved ? "Saved" : "Save"}
                      </button>
                    </div>
                    <p>{item.meaning}</p>
                    <p className="tutor-example"><em>{item.example}</em><br />{item.exampleTranslation}</p>
                  </article>
                );
              })}
            </div>
          )}
          {action === "grammar" && (
            <div className="tutor-result-stack">
              {actionResult.grammar.map((item) => (
                <section className="tutor-result-card" key={item.structure}>
                  <strong>{item.structure}</strong>
                  <p>{item.explanation}</p>
                  <p><b>Vì sao dùng ở đây:</b> {item.whyHere}</p>
                  <p className="tutor-example"><em>{item.example}</em><br />{item.exampleTranslation}</p>
                </section>
              ))}
            </div>
          )}
          {action === "structure" && (
            <div className="tutor-result-stack">
              {[
                ["Subject", actionResult.structure.subject],
                ["Predicate", actionResult.structure.predicate],
                ["Objects", actionResult.structure.objects],
                ["Clauses", actionResult.structure.clauses],
                ["Analysis", actionResult.structure.explanation],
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
                      <button className="tutor-check-answer" type="submit" disabled={answers[index] === undefined}>Check answer</button>
                    ) : (
                      <p className={isCorrect ? "tutor-feedback correct" : "tutor-feedback incorrect"} role="status">
                        {isCorrect ? "Correct!" : `Not quite. The answer is: ${item.choices[item.correctAnswer]}.`} {item.explanation}
                      </p>
                    )}
                  </form>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <p className="ai-tutor-hint">Choose a learning tool to explore this subtitle with AI.</p>
      )}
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
              <button type="button" className="secondary-button" onClick={() => setChosenSuggestion({ sourceText: editSource, translation: alternateForSource.translation })}>Dùng bản dịch M2M100</button>
              {chosenSuggestion?.sourceText === editSource && <button type="button" className="secondary-button" onClick={() => setChosenSuggestion(undefined)}>Quay lại bản dịch trước</button>}
            </div>}
          </div>}
          <form className="sentence-answer-form" onSubmit={saveEditedAnswer} key={`${editSource}-${initialAnswer}`}>
            <label>Bản dịch bạn muốn lưu
              <textarea name="answer" defaultValue={initialAnswer} required maxLength={4000} rows={3} placeholder="Nhập hoặc chỉnh bản dịch theo ngữ cảnh" />
            </label>
            <button type="submit" className="secondary-button" disabled={loading || alternateLoading}>Lưu bản dịch</button>
          </form>
          {editSaved && <p role="status">{savedSentenceOrigin(editSaved)} · đã lưu trên thiết bị.</p>}
          <p className="settings-help">Bản dịch tự động là gợi ý, có thể sai nghĩa hoặc thuật ngữ. Bạn có thể sửa trước khi lưu.</p>
        </section>
      )}
    </section>
  );
}
