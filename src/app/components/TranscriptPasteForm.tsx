"use client";

import { useEffect, useRef, useState } from "react";
import { parsePastedTranscript } from "@/lib/media/pasted-transcript";
import type { SubtitleCue } from "@/lib/media/subtitles";
import "../transcript-paste.css";

export default function TranscriptPasteForm({videoId, sourceLanguage, disabled, onImport, onCancel}: {
  videoId: string;
  sourceLanguage: string;
  disabled: boolean;
  onImport: (cues: SubtitleCue[]) => void;
  onCancel: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  const [text, setText] = useState("");
  const [end, setEnd] = useState("");
  const [result, setResult] = useState<ReturnType<typeof parsePastedTranscript>>();
  return <section className="content-card youtube-playlist-picker transcript-paste" aria-label="Dán bản chép lời có mốc giờ">
    <h2 ref={heading} tabIndex={-1}>Dán bản chép lời có mốc giờ</h2>
    <p>Trên <a href={`https://www.youtube.com/watch?v=${videoId}`} target="_blank" rel="noreferrer">video YouTube {videoId}</a>, nếu có mục bản chép lời, hãy bật mốc thời gian và sao chép phần lời thoại bạn có quyền sử dụng. Không cần tạo tệp SRT. Bản chép lời chỉ lưu trên thiết bị này; trình phát vẫn kết nối với YouTube.</p>
    <p>Ngôn ngữ gốc: {sourceLanguage}. Bản chép lời chỉ có mốc bắt đầu; mốc kết thúc dùng để hiển thị được ước tính từ mốc kế tiếp và thời điểm kết thúc bạn nhập.</p>
    <form className="transcript-paste-fields" onSubmit={event => { event.preventDefault(); setResult(parsePastedTranscript(text, end)); }}>
      <label htmlFor="paste-transcript-text">Bản chép lời</label>
      <textarea id="paste-transcript-text" rows={7} value={text} disabled={disabled} maxLength={1_000_000} onChange={event => { setText(event.target.value); setResult(undefined); }} placeholder={"0:00\nLời thoại đầu tiên\n0:05\nLời thoại tiếp theo"} />
      <label htmlFor="paste-transcript-end">Mốc kết thúc (phút:giây hoặc giờ:phút:giây)</label>
      <input id="paste-transcript-end" type="text" value={end} disabled={disabled} onChange={event => { setEnd(event.target.value); setResult(undefined); }} placeholder="5:30" maxLength={10} />
      <button type="submit" className="secondary-button" disabled={disabled}>Kiểm tra bản chép lời</button>
    </form>
    {result && !result.ok && <p role="alert">{result.error}</p>}
    {result?.ok && <div className="transcript-paste-preview">
      <strong role="status">{result.cues.length} đoạn có mốc bắt đầu hợp lệ</strong>
      <p>Đoạn đầu: {result.cues[0].text}</p>
      <p>Đoạn cuối: {result.cues.at(-1)?.text}</p>
      <button type="button" className="primary-button" disabled={disabled} onClick={() => onImport(result.cues)}>Tạo bài từ bản chép lời</button>
    </div>}
    <button type="button" className="secondary-button" disabled={disabled} onClick={onCancel}>Hủy dán bản chép lời</button>
  </section>;
}
