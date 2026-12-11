"use client";

import { useMemo, useState } from "react";
import { getLanguagePack, readLanguagePackState } from "@/lib/ai/language-packs";
import { translateLocalSentence } from "@/lib/ai/local-translation";
import { buildLessonOverview } from "@/lib/media/lesson-overview";
import { buildLessonPractice, type LessonExercise } from "@/lib/media/lesson-practice";
import type { SubtitleCue } from "@/lib/media/subtitles";

export default function VideoStudyGuide({ cues, language, targetLanguage, fromAudio, onListen }: {
  cues: readonly SubtitleCue[];
  language: string;
  targetLanguage: string;
  fromAudio?: boolean;
  onListen?: (cue: SubtitleCue) => void;
}) {
  const { overview, exercises } = useMemo(() => {
    const overview = buildLessonOverview(cues, language);
    return { overview, exercises: buildLessonPractice(cues, overview.keywords) };
  }, [cues, language]);
  const [translation, setTranslation] = useState("");
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState("");
  const pack = getLanguagePack("en-vi-optima-mt");
  if (!overview.excerpt) return null;

  async function translateOverview() {
    if (!pack || translating) return;
    setTranslating(true);
    setError("");
    try {
      const state = await readLanguagePackState(pack.packId);
      if (state?.status !== "ready" && !window.confirm(`Tải gói dịch Anh–Việt khoảng ${pack.requiredDownloadMiB.toFixed(0)} MiB để dịch trên thiết bị?`)) return;
      const result = await translateLocalSentence({ sentence: overview.excerpt, sourceLanguage: language, targetLanguage });
      setTranslation(result.translation);
    } catch {
      setError("Chưa dịch được trích đoạn. Bạn có thể thử lại.");
    } finally {
      setTranslating(false);
    }
  }

  return (
    <section className="content-card" aria-label="Bài học từ video">
      <h2>Bài học từ video</h2>
      {fromAudio && <p>Phụ đề được AI nhận dạng từ âm thanh.</p>}
      <h3>Trích đoạn mở đầu</h3>
      <blockquote>{overview.excerpt}</blockquote>
      {language === pack?.sourceLanguage && targetLanguage === pack?.targetLanguage && (
        translation ? <p lang="vi">{translation}</p> :
          <button type="button" className="secondary-button" onClick={() => void translateOverview()} disabled={translating}>
            {translating ? "Đang chuẩn bị bản dịch…" : "Dịch trích đoạn sang tiếng Việt"}
          </button>
      )}
      {error && <p role="alert">{error}</p>}
      {exercises.length > 0 && (
        <>
          <details>
            <summary>Từ vựng trong ngữ cảnh</summary>
            <dl>{exercises.map(({ term, cue }) => (
              <div key={term}>
                <dt><strong>{term}</strong></dt>
            <dd>{cue.normalizedText} {onListen && <button type="button" className="text-button" onClick={() => onListen(cue)}>Mở đoạn trong video</button>}</dd>
              </div>
            ))}</dl>
          </details>
          <details>
            <summary>Luyện nghe và điền từ ({exercises.length} câu)</summary>
            {exercises.map((exercise) => <Exercise key={exercise.cue.id} exercise={exercise} onListen={onListen ? () => onListen(exercise.cue) : undefined} />)}
          </details>
        </>
      )}
    </section>
  );
}

function Exercise({ exercise, onListen }: { exercise: LessonExercise; onListen?: () => void }) {
  const [answer, setAnswer] = useState("");
  const [checked, setChecked] = useState(false);
  const correct = answer.trim().toLowerCase() === exercise.term.toLowerCase();

  return (
    <form className="my-3 grid gap-2" onSubmit={(event) => { event.preventDefault(); setChecked(true); }}>
      <label className="grid gap-1">
        {exercise.question}
        <input className="rounded border border-current bg-transparent p-2" value={answer} onChange={(event) => { setAnswer(event.target.value); setChecked(false); }} autoComplete="off" />
      </label>
      <button className="secondary-button" type="submit" disabled={!answer.trim()}>Kiểm tra</button>
      {onListen && <button className="text-button" type="button" onClick={onListen}>Nghe đoạn này</button>}
      {checked && <p role="status">{correct ? "Đúng rồi." : `Đáp án trong video là “${exercise.term}”.`}</p>}
    </form>
  );
}
