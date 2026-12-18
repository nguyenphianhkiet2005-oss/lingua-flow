"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SubtitleCue } from "@/lib/media/subtitles";
import { listeningCues, type ClipAvailability, type ClipPlayback } from "@/lib/media/listening-practice";
import { chooseAudioMime, MAX_RECORDING_MS, microphoneError, validRecording } from "@/lib/media/speaking-practice";
import { LOCAL_SPEECH_PACK, detectSpeechRuntime } from "@/lib/ai/speech-packs";
import { decodeAudioBlob, readTranscriptionPackState, transcribeLocalAudio } from "@/lib/ai/local-transcription";
import { STORAGE_KEYS, type PracticeResult, type SpeakingPracticeResult } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";

const emptyResults: PracticeResult[] = [];
type Recording = { blob: Blob; url: string; durationMs: number };
type Capture = { recorder: MediaRecorder; stream: MediaStream; timer?: number; startedAt: number; chunks: Blob[] };
type CapturePhase = "idle" | "permission" | "recording" | "finishing";

export default function SpeakingPracticePanel({ cues, lessonId, sourceLanguage, explanationLanguage, selectedCueId, availability, playback, onPlay, onPauseOriginal }: {
  cues: readonly SubtitleCue[];
  lessonId?: string;
  sourceLanguage: string;
  explanationLanguage: string;
  selectedCueId?: string;
  availability: ClipAvailability;
  playback: ClipPlayback;
  onPlay: (id: string) => void;
  onPauseOriginal: () => void;
}) {
  const eligible = listeningCues(cues);
  const [index, setIndex] = useState(() => Math.max(0, eligible.findIndex(cue => cue.id === selectedCueId)));
  const currentIndex = Math.min(index, Math.max(0, eligible.length - 1));
  const cue = eligible[currentIndex];
  const [phase, setPhase] = useState<CapturePhase>("idle");
  const [recording, setRecording] = useState<Recording | null>(null);
  const [error, setError] = useState("");
  const [heardRecording, setHeardRecording] = useState(false);
  const [recognized, setRecognized] = useState("");
  const [transcribing, setTranscribing] = useState("");
  const [speechError, setSpeechError] = useState("");
  const [includeText, setIncludeText] = useState(false);
  const [saved, setSaved] = useState<SpeakingPracticeResult["selfAssessment"] | null>(null);
  const [results, setResults] = usePersistentState<PracticeResult[]>(STORAGE_KEYS.practiceResults, emptyResults);
  const active = useRef<Capture | null>(null);
  const generation = useRef(0);
  const recordingUrl = useRef<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const phaseRef = useRef<CapturePhase>("idle");

  function changePhase(value: CapturePhase) {
    phaseRef.current = value;
    setPhase(value);
  }

  const disposeCapture = useCallback(() => {
    generation.current++;
    const session = active.current;
    active.current = null;
    if (session) {
      window.clearTimeout(session.timer);
      session.recorder.onstop = null;
      session.recorder.ondataavailable = null;
      session.recorder.onerror = null;
      try { if (session.recorder.state !== "inactive") session.recorder.stop(); } catch { /* release tracks regardless */ }
      session.stream.getTracks().forEach(track => track.stop());
    }
    if (recordingUrl.current) {
      URL.revokeObjectURL(recordingUrl.current);
      recordingUrl.current = null;
    }
  }, []);

  useEffect(() => {
    function interrupt() {
      if (phaseRef.current === "idle") return;
      disposeCapture();
      phaseRef.current = "idle";
      setPhase("idle");
      setError("Đã dừng ghi âm khi rời trang. Hãy ghi lại.");
    }
    function onVisibility() { if (document.hidden) interrupt(); }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", interrupt);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", interrupt);
      disposeCapture();
    };
  }, [disposeCapture]);

  function resetTake() {
    audioRef.current?.pause();
    disposeCapture();
    changePhase("idle");
    setRecording(null);
    setHeardRecording(false);
    setRecognized("");
    setSpeechError("");
    setIncludeText(false);
    setSaved(null);
    setError("");
  }

  function stopCapture() {
    const session = active.current;
    if (!session || session.recorder.state === "inactive") return;
    window.clearTimeout(session.timer);
    changePhase("finishing");
    try { session.recorder.stop(); }
    catch (failure) { resetTake(); setError(microphoneError(failure)); }
    finally { session.stream.getTracks().forEach(track => track.stop()); }
  }

  async function startCapture() {
    if (!cue || phaseRef.current !== "idle" || transcribing) return;
    resetTake();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Trình duyệt chưa hỗ trợ micro hoặc ghi âm trong trang này. Hãy mở LinguaFlow qua HTTPS trên trình duyệt hỗ trợ.");
      return;
    }
    onPauseOriginal();
    const token = generation.current;
    changePhase("permission");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      if (token !== generation.current) { stream.getTracks().forEach(track => track.stop()); return; }
      const mime = chooseAudioMime(type => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const session: Capture = { recorder, stream, startedAt: performance.now(), chunks: [] };
      active.current = session;
      recorder.ondataavailable = event => { if (event.data.size) session.chunks.push(event.data); };
      recorder.onerror = () => {
        if (token !== generation.current) return;
        resetTake();
        setError("Ghi âm bị gián đoạn. Hãy thử lại.");
      };
      recorder.onstop = () => {
        window.clearTimeout(session.timer);
        session.stream.getTracks().forEach(track => track.stop());
        if (token !== generation.current || active.current !== session) return;
        active.current = null;
        const durationMs = Math.round(performance.now() - session.startedAt);
        const blob = new Blob(session.chunks, { type: recorder.mimeType || session.chunks[0]?.type || "audio/webm" });
        changePhase("idle");
        if (!validRecording(durationMs, blob.size)) { setError("Bản ghi quá ngắn, rỗng hoặc vượt giới hạn. Hãy ghi lại (tối đa 30 giây)."); return; }
        const url = URL.createObjectURL(blob);
        recordingUrl.current = url;
        setRecording({ blob, durationMs, url });
      };
      recorder.start();
      changePhase("recording");
      session.timer = window.setTimeout(stopCapture, MAX_RECORDING_MS);
    } catch (failure) {
      stream?.getTracks().forEach(track => track.stop());
      if (token !== generation.current) return;
      resetTake();
      setError(microphoneError(failure));
    }
  }

  async function recognize() {
    if (!recording || transcribing || saved || phaseRef.current !== "idle") return;
    if (detectSpeechRuntime() === "unsupported-device") { setSpeechError("Thiết bị này chưa hỗ trợ mô hình nhận dạng cục bộ. Bạn vẫn có thể nghe và tự đánh giá."); return; }
    const token = generation.current;
    const blob = recording.blob;
    setSpeechError("");
    setRecognized("");
    setIncludeText(false);
    setTranscribing("Đang kiểm tra gói nhận dạng…");
    try {
      const pack = await readTranscriptionPackState().catch(() => undefined);
      if (token !== generation.current) return;
      if (pack?.status !== "ready" && !window.confirm(`Tải gói nhận dạng Whisper cục bộ khoảng ${LOCAL_SPEECH_PACK.requiredDownloadMiB.toFixed(0)} MiB? Bản ghi không được gửi lên máy chủ.`)) return;
      setTranscribing("Đang giải mã bản ghi…");
      const audio = await decodeAudioBlob(blob);
      if (token !== generation.current) return;
      setTranscribing("Đang nhận dạng trên thiết bị…");
      const output = await transcribeLocalAudio({ audio, sourceLanguage, onProgress: event => {
        if (token !== generation.current) return;
        if (event.status === "progress_total" && typeof event.progress === "number") setTranscribing(`Đang tải mô hình: ${Math.round(event.progress)}%`);
        if (event.status === "inference") setTranscribing("Đang nhận dạng trên thiết bị…");
      } });
      if (token !== generation.current) return;
      if (!output.text.trim()) throw new Error("empty transcription");
      setRecognized(output.text.trim());
    } catch {
      if (token === generation.current) setSpeechError("Chưa nhận dạng được bản ghi. Bạn vẫn có thể tự nghe và đánh giá, hoặc thử lại.");
    } finally {
      if (token === generation.current) setTranscribing("");
    }
  }

  function save(assessment: SpeakingPracticeResult["selfAssessment"]) {
    if (!cue || !recording || !heardRecording || saved || transcribing) return;
    const attempt: SpeakingPracticeResult = {
      id: crypto.randomUUID(), activity: "speaking-shadowing", lessonId, sourceCueId: cue.id, sentence: cue.text,
      sourceLanguage, explanationLanguage, recordingDurationMs: recording.durationMs, selfAssessment: assessment,
      ...(includeText && recognized ? { recognizedText: recognized } : {}), answeredAt: new Date().toISOString(),
    };
    setResults(current => [...current, attempt]);
    setSaved(assessment);
  }

  function move(next: number) {
    onPauseOriginal();
    resetTake();
    setIndex(next);
  }

  const captureBusy = phase !== "idle";
  const originalPhase = playback.cueId === cue?.id ? playback.status : "idle";
  const modelBusy = Boolean(transcribing);
  const count = results.filter(item => item.activity === "speaking-shadowing" && item.lessonId === lessonId && item.sourceLanguage === sourceLanguage).length;
  return <section className="content-card listening-practice speaking-practice" aria-label="Luyện nói nhại theo câu">
    <h2>Luyện nói nhại theo câu</h2>
    <p>Nghe mẫu nếu có, đọc lại câu, nghe bản ghi rồi tự đánh giá. Không có điểm phát âm tự động.</p>
    <p className="settings-help">Chỉ bật micro khi bạn bấm ghi. Âm thanh ở bộ nhớ phiên này, không tải lên hoặc lưu tự động; khi chuyển câu hoặc rời tab bài học, bản ghi bị bỏ. Chỉ kết quả tự đánh giá và văn bản bạn chọn lưu mới được giữ trên thiết bị.</p>
    {!cue ? <p role="status">{cues.some(item => item.origin === "pasted-start") ? "Bản chép lời chỉ có mốc bắt đầu. Hãy nhập SRT/VTT có mốc kết thúc chính xác để luyện nói theo đoạn." : "Chưa có đoạn lời thoại ngắn phù hợp để luyện nói."}</p> : <div className="listening-exercise">
      <div className="listening-navigation">
        <button type="button" className="secondary-button" disabled={currentIndex === 0 || modelBusy} onClick={() => move(currentIndex - 1)}>Đoạn trước</button>
        <span aria-live="polite">Đoạn {currentIndex + 1}/{eligible.length}</span>
        <button type="button" className="secondary-button" disabled={currentIndex === eligible.length - 1 || modelBusy} onClick={() => move(currentIndex + 1)}>Đoạn sau</button>
      </div>
      <blockquote className="tutor-result-card">{cue.text}</blockquote>
      {availability === "ready" ? <button type="button" className="secondary-button" disabled={captureBusy || originalPhase === "starting" || originalPhase === "playing"} onClick={() => { audioRef.current?.pause(); onPlay(cue.id); }}>Nghe mẫu gốc</button>
        : <p role="status">{availability === "none" ? "Bài chỉ có văn bản: có thể tự đọc nhưng không có âm thanh mẫu." : availability === "loading" ? "Đang kết nối âm thanh mẫu…" : "Âm thanh mẫu chưa phát được; vẫn có thể tự đọc."}</p>}
      {originalPhase === "starting" && <p role="status">Đang yêu cầu phát mẫu…</p>}
      {originalPhase === "playing" && <p role="status">Đang phát mẫu gốc…</p>}
      {originalPhase === "error" && <p role="alert">Không phát hết mẫu gốc. Bạn có thể thử lại.</p>}
      {!recording && phase === "idle" && <button type="button" className="primary-button" onClick={() => void startCapture()}>Bắt đầu ghi âm</button>}
      {phase === "permission" && <><p role="status">Đang chờ quyền micro…</p><button type="button" className="secondary-button" onClick={resetTake}>Hủy yêu cầu micro</button></>}
      {phase === "recording" && <><p role="status">Đang ghi âm · tự dừng sau 30 giây</p><button type="button" className="primary-button" onClick={stopCapture}>Dừng ghi âm</button><button type="button" className="text-button" onClick={resetTake}>Hủy bản ghi</button></>}
      {phase === "finishing" && <p role="status">Đang tạo bản ghi…</p>}
      {error && <p role="alert">{error}</p>}
      {recording && <div className="listening-exercise">
        <strong>Bản ghi của bạn · {(recording.durationMs / 1000).toFixed(1)} giây</strong>
        <audio controls preload="metadata" ref={audioRef} src={recording.url} aria-label="Nghe bản ghi của bạn" onPlay={onPauseOriginal} onEnded={() => setHeardRecording(true)} onError={() => setError("Không thể phát bản ghi này. Hãy ghi lại.")} />
        {!heardRecording && <p className="settings-help">Nghe hết bản ghi để mở tự đánh giá.</p>}
        {!saved && <button type="button" className="secondary-button" disabled={modelBusy} onClick={() => void recognize()}>Nhận dạng lời nói trên thiết bị (tùy chọn)</button>}
        {transcribing && <p role="status">{transcribing}</p>}
        {speechError && <p role="alert">{speechError}</p>}
        {recognized && <div className="tutor-result-card">
          <strong>Whisper nhận dạng (có thể sai):</strong><p>{recognized}</p>
          <p className="settings-help">Đối chiếu với câu gốc; đây không phải điểm phát âm.</p>
          {!saved && <label><input type="checkbox" checked={includeText} onChange={event => setIncludeText(event.target.checked)} /> Lưu cả văn bản nhận dạng với kết quả</label>}
        </div>}
        {saved ? <p role="status">Đã lưu tự đánh giá: {saved === "satisfied" ? "Hài lòng với lượt này" : "Cần luyện lại"}. Không có điểm tự động.</p> :
          <div className="listening-navigation" role="group" aria-label="Tự đánh giá lượt nói">
            <button type="button" className="secondary-button" disabled={!heardRecording || modelBusy} onClick={() => save("repeat")}>Lưu: Cần luyện lại</button>
            <button type="button" className="secondary-button" disabled={!heardRecording || modelBusy} onClick={() => save("satisfied")}>Lưu: Hài lòng</button>
          </div>}
        <button type="button" className="text-button" disabled={modelBusy} onClick={resetTake}>Bỏ bản ghi / Ghi lại</button>
      </div>}
    </div>}
    <p className="settings-help">Số lượt tự đánh giá đã lưu cho bài/ngôn ngữ: {count}.</p>
  </section>;
}
