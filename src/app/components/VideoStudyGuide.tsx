"use client";

import { useMemo, useState } from "react";
import { getLanguagePack, readLanguagePackState } from "@/lib/ai/language-packs";
import { translateLocalSentence } from "@/lib/ai/local-translation";
import { summarizeVideoLocally, videoSummaryInputs, type VideoSummarySection } from "@/lib/ai/local-video-summary";
import { buildLessonOverview, pickOverviewCues } from "@/lib/media/lesson-overview";
import { buildLessonPractice, type LessonExercise } from "@/lib/media/lesson-practice";
import type { SubtitleCue } from "@/lib/media/subtitles";

export default function VideoStudyGuide({ cues, language, targetLanguage, fromAudio, onListen, mode }: {
  cues: readonly SubtitleCue[];
  language: string;
  targetLanguage: string;
  fromAudio?: boolean;
  onListen?: (cue: SubtitleCue) => void;
  mode: "overview" | "practice";
}) {
  const { exercises, highlights } = useMemo(() => {
    const overview = buildLessonOverview(cues, language);
    const highlights = pickOverviewCues(cues, overview.keywords);
    return { exercises: buildLessonPractice(cues, overview.keywords), highlights };
  }, [cues, language]);
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState("");
  const [summarySections, setSummarySections] = useState<Array<VideoSummarySection & { vietnamese: string }>>([]);
  const [summaryStatus, setSummaryStatus] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const pack = getLanguagePack("en-vi-optima-mt");
  const remaining = highlights.filter((cue) => !translations[cue.id]);

  async function translateOverview() {
    if (!pack || translating) return;
    setTranslating(true);
    setError("");
    try {
      const state = await readLanguagePackState(pack.packId);
      if (state?.status !== "ready" && !window.confirm(`Tải gói dịch Anh–Việt khoảng ${pack.requiredDownloadMiB.toFixed(0)} MiB để dịch trên thiết bị?`)) return;
      for (const cue of remaining) {
        const result = await translateLocalSentence({ sentence: cue.normalizedText, sourceLanguage: language, targetLanguage });
        setTranslations((current) => ({ ...current, [cue.id]: result.translation }));
      }
    } catch {
      setError("Chưa dịch xong các đoạn. Bạn có thể thử lại.");
    } finally {
      setTranslating(false);
    }
  }

  async function prepareVideoSummary() {
    if (summaryStatus || !pack) return;
    const inputs = videoSummaryInputs(cues);
    if (!inputs.length) return;
    if (!window.confirm("Tạo bản tóm tắt bằng AI trên thiết bị? Lần đầu cần tải mô hình tóm tắt khoảng 80 MB, cộng gói dịch Anh–Việt nếu chưa có.")) return;
    setSummaryStatus("Đang tải mô hình và tóm tắt lời thoại…");
    setSummaryError("");
    setSummarySections([]);
    try {
      const sections: VideoSummarySection[] = [];
      await summarizeVideoLocally(inputs, (section) => {
        sections.push(section);
        setSummaryStatus(`Đã tóm tắt ${sections.length}/${inputs.length} phần…`);
      });
      if (!sections.length) throw new Error("Empty video summary.");
      setSummaryStatus("Đang dịch bản tóm tắt sang tiếng Việt…");
      for (const section of sections) {
        const { translation } = await translateLocalSentence({ sentence: section.summary, sourceLanguage: language, targetLanguage });
        setSummarySections((current) => [...current, { ...section, vietnamese: translation }]);
      }
    } catch {
      setSummaryError("Chưa tạo xong bản tóm tắt. Bạn vẫn có thể học từ các đoạn trích bên dưới.");
    } finally {
      setSummaryStatus("");
    }
  }

  if (mode === "overview") return (
    <section className="content-card video-overview" aria-label="Nội dung video">
      <h2>Nội dung video</h2>
      {fromAudio && <p>Phụ đề được AI nhận dạng từ âm thanh.</p>}
      {language === pack?.sourceLanguage && targetLanguage === pack?.targetLanguage && cues.length > 0 && (
        <button type="button" className="primary-button" disabled={!!summaryStatus} onClick={() => void prepareVideoSummary()}>
          {summarySections.length > 0 ? "Tạo lại bản tóm tắt AI" : "Tóm tắt bằng AI"}
        </button>
      )}
      {summaryStatus && <p role="status">{summaryStatus}</p>}
      {summaryError && <p role="alert">{summaryError}</p>}
      {summarySections.length > 0 && <section className="video-overview" aria-label="Tóm tắt AI bằng tiếng Việt">
        <h3>Tóm tắt AI bằng tiếng Việt</h3>
        <p>AI tóm tắt từ các đoạn lời thoại được chọn. Nghe lại để đối chiếu.</p>
        <ol>{summarySections.map(({ cue, vietnamese }) => {
          const seconds = Math.floor(cue.startMs / 1000);
          const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
          return <li key={cue.id}>
            {onListen ? <button className="text-button" type="button" onClick={() => onListen(cue)}>Nghe từ {time}</button> : <span>{time}</span>}
            <p lang="vi">{vietnamese}</p>
          </li>;
        })}</ol>
      </section>}
      {highlights.length === 0 ? <p>Chưa có đoạn lời thoại đủ dài để chọn ý chính.</p> : (
        <>
          <p>Các đoạn tiêu biểu được chọn từ lời thoại.</p>
          <ol>
            {highlights.map((cue) => {
              const seconds = Math.floor(cue.startMs / 1000);
              const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
              return <li key={cue.id}>
                {onListen ? <button className="text-button" type="button" onClick={() => onListen(cue)}>Nghe tại {time}</button> : <span>{time}</span>}
                <blockquote>{cue.normalizedText}</blockquote>
                {translations[cue.id] && <p lang="vi" className="transcript-translation">{translations[cue.id]}</p>}
              </li>;
            })}
          </ol>
          {!!remaining.length && language === pack?.sourceLanguage && targetLanguage === pack?.targetLanguage && (
            <button type="button" className="secondary-button" onClick={() => void translateOverview()} disabled={translating}>
              {translating ? "Đang dịch nội dung…" : "Dịch các đoạn sang tiếng Việt"}
            </button>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </section>
  );

  return (
    <section className="content-card" aria-label="Bài học từ video">
      <h2>Bài học từ video</h2>
      {exercises.length === 0 && <p>Chưa có đủ lời thoại để tạo bài điền từ cho video này.</p>}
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
