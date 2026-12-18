import { parseSubtitleFileName, parseSubtitleText, type SubtitleCue } from "./subtitles.ts";

const MAX_SUBTITLE_BYTES = 2_000_000;

type SubtitleImport = { ok: false; error: string } | {
  ok: true;
  sourceType: "youtube" | "local";
  source: string;
  sourceUrl?: string;
  title: string;
  cues: SubtitleCue[];
};

/** Attach user-provided timed captions to exactly the video that failed, or open a transcript-only lesson. */
export async function readSubtitleImport(file: File, videoId?: string): Promise<SubtitleImport> {
  if (videoId !== undefined && !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    return { ok: false, error: "Mã video YouTube không hợp lệ." };
  }
  const format = parseSubtitleFileName(file.name);
  if (!format) return { ok: false, error: "Hãy chọn tệp phụ đề SRT hoặc VTT." };
  if (file.size > MAX_SUBTITLE_BYTES) return { ok: false, error: "Tệp phụ đề quá lớn (tối đa 2 MB)." };
  try {
    const { cues } = parseSubtitleText(await file.text(), format);
    if (!cues.length) return { ok: false, error: "Tệp không có phụ đề đọc được. Kiểm tra nội dung và mốc thời gian rồi thử lại." };
    if (cues.length > 10000) return { ok: false, error: "Tệp có quá nhiều đoạn phụ đề. Hãy chia tệp thành các phần nhỏ hơn." };
    return {
      ok: true,
      sourceType: videoId ? "youtube" : "local",
      source: videoId ? "YouTube · Phụ đề từ tệp" : "Phụ đề từ tệp",
      sourceUrl: videoId ? `https://www.youtube.com/watch?v=${videoId}` : undefined,
      title: file.name.replace(/\.[^.]+$/, "") || (videoId ? "Video YouTube" : "Bài học phụ đề"),
      cues,
    };
  } catch {
    return { ok: false, error: "Không đọc được tệp phụ đề. Hãy chọn lại tệp." };
  }
}
