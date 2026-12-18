import { createStableId } from "../domain/ids.ts";
import type { SubtitleCue } from "./subtitles.ts";

const maxTimeMs = 24 * 60 * 60 * 1000;
const clock = /^(\d{1,4}):(\d{2})(?::(\d{2}))?$/;

function timestamp(value: string): number | null {
  const match = clock.exec(value);
  if (!match) return null;
  const first = Number(match[1]), second = Number(match[2]), third = match[3] === undefined ? undefined : Number(match[3]);
  if (second >= 60 || (third !== undefined && third >= 60)) return null;
  const ms = (third === undefined ? first * 60 + second : first * 3600 + second * 60 + third) * 1000;
  return ms <= maxTimeMs ? ms : null;
}

type PasteResult = { ok: false; error: string } | { ok: true; cues: SubtitleCue[] };

/** Parse copied, visible transcript text. Starts are supplied; ends are only display boundaries. */
export function parsePastedTranscript(text: string, endTime: string): PasteResult {
  const failure = (error: string): PasteResult => ({ ok: false, error });
  if (text.length > 1_000_000) return failure("Bản chép lời quá dài. Hãy chia thành các phần nhỏ hơn.");
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!lines.length) return failure("Hãy dán bản chép lời có mốc thời gian.");
  if (lines.some(line => line.includes("-->"))) return failure("Đây có vẻ là SRT hoặc VTT. Hãy nhập tệp phụ đề thay vì dán.");
  // One format per paste: timestamp on its own line, or timestamp followed by text.
  const first = /^([\d:]+)(?:\s+(.+))?$/.exec(lines[0]);
  if (!first || timestamp(first[1]) === null) return failure("Dòng đầu phải bắt đầu bằng mốc giờ như 0:15. Bỏ tiêu đề và chỉ sao chép lời thoại có mốc.");
  const inline = !!first[2];
  const entries: { startMs: number; parts: string[] }[] = [];
  for (const line of lines) {
    const marker = /^([\d:]+)(?:\s+(.+))?$/.exec(line);
    const possibleClock = marker?.[1].includes(":");
    if (possibleClock && (inline || !marker?.[2])) {
      const startMs = timestamp(marker![1]);
      if (startMs === null) return failure("Có mốc thời gian không hợp lệ. Dùng phút:giây hoặc giờ:phút:giây.");
      const previous = entries.at(-1);
      if (previous && (!previous.parts.length || startMs <= previous.startMs)) return failure("Mỗi mốc phải có lời thoại và tăng dần, không trùng hoặc đảo thứ tự.");
      if (entries.length >= 10000) return failure("Bản chép lời có quá nhiều đoạn (tối đa 10.000).");
      entries.push({ startMs, parts: marker?.[2] ? [marker[2]] : [] });
    } else {
      const previous = entries.at(-1);
      if (!previous) return failure("Thiếu mốc thời gian đầu tiên.");
      previous.parts.push(line);
    }
  }
  if (!entries.length || entries.some(entry => !entry.parts.length || entry.parts.join(" ").length > 4000)) {
    return failure("Mỗi mốc cần lời thoại không trống và không quá 4.000 ký tự.");
  }
  const finalEnd = timestamp(endTime.trim());
  if (finalEnd === null || finalEnd <= entries[entries.length - 1].startMs) {
    return failure("Nhập mốc kết thúc sau mốc cuối cùng, ví dụ thời lượng video 5:30.");
  }
  return { ok: true, cues: entries.map((entry, index) => {
    const content = entry.parts.join(" ").replace(/\s+/g, " ").trim();
    return { id: createStableId("cue"), cueIndex: index, startMs: entry.startMs,
      endMs: entries[index + 1]?.startMs ?? finalEnd, text: content, normalizedText: content, origin: "pasted-start" };
  }) };
}
