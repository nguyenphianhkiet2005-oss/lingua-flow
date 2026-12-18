"use client";

import { useState } from "react";
import type { SubtitleCue } from "@/lib/media/subtitles";
import { listeningCues, matchesDictation, type ClipAvailability, type ClipPlayback } from "@/lib/media/listening-practice";
import { STORAGE_KEYS, type PracticeResult } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";

const initialResults: PracticeResult[] = [];

export default function ListeningPracticePanel({ cues, lessonId, sourceLanguage, explanationLanguage, selectedCueId, availability, playback, onPlay, onStop }: {
  cues: readonly SubtitleCue[];
  lessonId?: string;
  sourceLanguage: string;
  explanationLanguage: string;
  selectedCueId?: string;
  availability: ClipAvailability;
  playback: ClipPlayback;
  onPlay: (id: string) => void;
  onStop: () => void;
}) {
  const eligible = listeningCues(cues);
  const [index, setIndex] = useState(() => Math.max(0, eligible.findIndex(cue => cue.id === selectedCueId)));
  const currentIndex = Math.min(index, Math.max(0, eligible.length - 1));
  const cue = eligible[currentIndex];
  const [results, setResults] = usePersistentState<PracticeResult[]>(STORAGE_KEYS.practiceResults, initialResults);
  const [answer, setAnswer] = useState("");
  const [checked, setChecked] = useState<boolean | null>(null);
  const [revealed, setRevealed] = useState(false);
  const phase = playback.cueId === cue?.id ? playback.status : "idle";
  const busy = phase === "starting" || phase === "playing";
  const count = results.filter(item => item.activity === "listening-dictation" && item.lessonId === lessonId && item.sourceLanguage === sourceLanguage).length;

  function changeCue(next: number) {
    onStop();
    setIndex(next);
    setAnswer("");
    setChecked(null);
    setRevealed(false);
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cue || phase !== "completed" || checked !== null || revealed || !answer.trim()) return;
    const correct = matchesDictation(answer, cue.text);
    setChecked(correct);
    setResults(current => [...current, {
      id: crypto.randomUUID(), activity: "listening-dictation", lessonId, sourceCueId: cue.id,
      sentence: cue.text, sourceLanguage, explanationLanguage,
      question: "Nghe và chép lại lời thoại", questionIndex: currentIndex,
      selectedAnswer: correct ? 0 : 1, correctAnswer: 0,
      selectedAnswerText: answer.trim(), correctAnswerText: cue.text,
      isCorrect: correct, answeredAt: new Date().toISOString(),
    }]);
  }

  return <section className="content-card listening-practice" aria-label="Luyện nghe chép chính tả">
    <h2>Luyện nghe chép chính tả</h2>
    <p>Nghe một đoạn từ video hoặc âm thanh gốc, rồi nhập lời thoại. Phụ đề của LinguaFlow được ẩn trong lúc luyện; nếu video có phụ đề riêng, hãy tắt CC.</p>
    {!cue && cues.some(item => item.origin === "pasted-start") && <p role="status">Bản chép lời chỉ có mốc bắt đầu. Hãy nhập SRT/VTT có mốc kết thúc chính xác để luyện nghe có kiểm tra đáp án.</p>}
    {availability === "none" ? <p role="status">Bài chỉ có văn bản, chưa có video hoặc âm thanh để luyện nghe. Hãy thêm tệp phát được trong tùy chọn video.</p>
      : availability === "loading" ? <p role="status">Đang kết nối trình phát…</p>
        : availability === "error" ? <p role="alert">Chưa thể phát âm thanh. Kiểm tra trình phát hoặc thử kết nối lại; không ghi nhận kết quả nghe.</p>
          : !cue ? <p role="status">Chưa có đoạn phụ đề phù hợp (0,5–30 giây) để luyện nghe.</p> : null}
    {cue && <div className="listening-exercise">
      <div className="listening-navigation">
        <button type="button" className="secondary-button" disabled={currentIndex === 0} onClick={() => changeCue(currentIndex - 1)}>Đoạn trước</button>
        <span aria-live="polite">Đoạn {currentIndex + 1}/{eligible.length} · {(cue.startMs / 1000).toFixed(1)}s–{(cue.endMs / 1000).toFixed(1)}s</span>
        <button type="button" className="secondary-button" disabled={currentIndex === eligible.length - 1} onClick={() => changeCue(currentIndex + 1)}>Đoạn sau</button>
      </div>
      <button type="button" className="primary-button" disabled={availability !== "ready" || busy} onClick={() => onPlay(cue.id)}>{phase === "completed" || phase === "error" ? "Nghe lại đoạn" : "Phát đoạn nghe"}</button>
      {busy && <button type="button" className="secondary-button" onClick={onStop}>Dừng đoạn nghe</button>}
      {phase === "starting" && <p role="status">Đang yêu cầu phát đoạn…</p>}
      {phase === "playing" && <p role="status">Đang phát đoạn nghe…</p>}
      {phase === "completed" && <p role="status">Trình phát đã đi hết đoạn. Bạn có thể kiểm tra câu trả lời.</p>}
      {phase === "error" && <p role="alert">Không phát hết đoạn. Hãy nghe lại trước khi kiểm tra.</p>}
      <form className="sentence-answer-form" onSubmit={submit}>
        <label>Nhập lời thoại bạn nghe được
          <textarea value={answer} disabled={checked !== null || revealed} onChange={event => setAnswer(event.target.value)} rows={3} maxLength={1000} autoComplete="off" spellCheck={false} />
        </label>
        <button type="submit" className="secondary-button" disabled={phase !== "completed" || !answer.trim() || checked !== null || revealed}>Kiểm tra chính tả</button>
      </form>
      {checked !== null && <div role="status" className="tutor-result-card">
        <strong>{checked ? "Khớp lời thoại!" : "Chưa khớp lời thoại."}</strong>
        <p>Đáp án theo phụ đề: <span>{cue.text}</span></p>
        <p>Chỉ so khớp văn bản (bỏ qua chữ hoa và dấu câu thông thường), không đánh giá phát âm hoặc mức độ thành thạo.</p>
      </div>}
      {revealed && <p role="status">Lời thoại tham chiếu: {cue.text}. Không ghi điểm lượt xem đáp án.</p>}
      {checked === null && !revealed && <button type="button" className="text-button" onClick={() => { onStop(); setRevealed(true); }}>Xem đáp án, không ghi điểm</button>}
      {(checked !== null || revealed) && <button type="button" className="text-button" onClick={() => changeCue(currentIndex)}>Luyện lại đoạn này</button>}
    </div>}
    <p className="settings-help">Số lần kiểm tra đã lưu trên thiết bị cho bài/cặp nguồn này: {count}. Phụ đề nhập vào hoặc AI tạo có thể chưa chính xác.</p>
  </section>;
}
