import { createStableId } from "../domain/ids.ts";
import { validateSubtitleCue } from "../domain/validation.ts";

export type SubtitleCue = {
  id: string;
  cueIndex: number;
  startMs: number;
  endMs: number;
  text: string;
  normalizedText: string;
  origin?: "local-asr" | "pasted-start";
};

export type SubtitleParseResult = {
  format: "srt" | "vtt";
  cues: SubtitleCue[];
  warnings: string[];
};

function parseTimestamp(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  const parts = normalized.split(":");
  if (parts.length < 2 || parts.length > 3) return null;
  const secondsPart = Number(parts.at(-1));
  const minutesPart = Number(parts.at(-2));
  const hoursPart = parts.length === 3 ? Number(parts[0]) : 0;
  if (![secondsPart, minutesPart, hoursPart].every(Number.isFinite)) return null;
  if (secondsPart < 0 || secondsPart >= 60 || minutesPart < 0 || minutesPart >= 60 || hoursPart < 0) return null;
  return Math.round((hoursPart * 3600 + minutesPart * 60 + secondsPart) * 1000);
}

function parseCueBlock(block: string, cueIndex: number, format: "srt" | "vtt", warnings: string[]): SubtitleCue | null {
  const lines = block.replace(/^\uFEFF/, "").split(/\r?\n/);
  const timingIndex = lines.findIndex((line) => line.includes("-->"));
  if (timingIndex < 0) return null;
  const timing = lines[timingIndex].split("-->");
  if (timing.length !== 2) {
    warnings.push("Cue " + (cueIndex + 1) + " has an invalid timing line.");
    return null;
  }
  const startMs = parseTimestamp(timing[0]);
  const endMs = parseTimestamp(timing[1].trim().split(/\s+/)[0]);
  const text = lines.slice(timingIndex + 1).join("\n").trim();
  if (startMs === null || endMs === null) {
    warnings.push("Cue " + (cueIndex + 1) + " has an invalid timestamp and was skipped.");
    return null;
  }
  const validation = validateSubtitleCue({ startMs, endMs, text }, "cue");
  if (!validation.ok) {
    warnings.push("Cue " + (cueIndex + 1) + " was skipped: " + validation.issues.map((issue) => issue.message).join(" "));
    return null;
  }
  if (format === "vtt" && lines[timingIndex].includes("align:")) {
    warnings.push("Cue " + (cueIndex + 1) + " contains VTT alignment metadata; text alignment is not persisted.");
  }
  return {
    id: createStableId("cue"),
    cueIndex,
    startMs,
    endMs,
    text,
    normalizedText: text.replace(/\s+/g, " ").trim(),
  };
}

export function parseSubtitleText(text: string, formatHint?: "srt" | "vtt"): SubtitleParseResult {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  const format: "srt" | "vtt" = formatHint ?? (/^WEBVTT(?:\s|$)/i.test(normalized) ? "vtt" : "srt");
  const warnings: string[] = [];
  const blocks = normalized.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];
  let cueIndex = 0;

  for (const block of blocks) {
    if (!block.trim() || (format === "vtt" && /^(WEBVTT|NOTE|STYLE|REGION)(\s|$)/i.test(block.trim()))) continue;
    const cue = parseCueBlock(block, cueIndex, format, warnings);
    if (!cue) continue;
    if (cues.at(-1) && cue.startMs < (cues.at(-1)?.endMs ?? 0)) {
      warnings.push("Cue " + (cueIndex + 1) + " overlaps the previous cue; original boundaries were preserved.");
    }
    cues.push(cue);
    cueIndex += 1;
  }

  if (!cues.length) warnings.push("No valid subtitle cues were found.");
  return { format, cues, warnings };
}

export function parseSubtitleFileName(fileName: string): "srt" | "vtt" | null {
  const extension = fileName.toLocaleLowerCase().split(".").pop();
  return extension === "srt" || extension === "vtt" ? extension : null;
}

export function serializeSubtitleCues(cues: readonly SubtitleCue[], format: "srt" | "vtt"): string {
  const timestamp = (milliseconds: number, separator: "." | ",") => {
    const total = Math.max(0, Math.round(milliseconds));
    const hours = Math.floor(total / 3600000);
    const minutes = Math.floor((total % 3600000) / 60000);
    const seconds = Math.floor((total % 60000) / 1000);
    const millis = total % 1000;
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}${separator}${String(millis).padStart(3, "0")}`;
  };
  const separator = format === "srt" ? "," : ".";
  const blocks = cues.map((cue, index) => `${format === "srt" ? index + 1 : ""}${format === "srt" ? "\n" : ""}${timestamp(cue.startMs, separator)} --> ${timestamp(cue.endMs, separator)}\n${cue.text}`);
  return `${format === "vtt" ? "WEBVTT\n\n" : ""}${blocks.join("\n\n")}\n`;
}


// A learning-only context, never a replacement for the timed source cues.
// Join only a short, contiguous, clearly continued single sentence.
export function buildCompleteSentenceContext(cues: readonly SubtitleCue[], selectedId: string): { text: string; cueCount: number; cueIds: string[] } | undefined {
  const selected = cues.findIndex((cue) => cue.id === selectedId);
  if (selected < 0) return;
  const normalized = (cue: SubtitleCue) => cue.text.replace(/\s+/g, " ").trim();
  const terminal = /[.!?]["'”’)]?$/u;
  const safeFragment = (text: string) => text.length > 0 &&
    !/[[\]<>]|^(?:[-–—]|>>)|\.(?!\d|["'”’)]?$)|[!?](?!["'”’)]?$)/u.test(text);
  const canJoin = (first: SubtitleCue, second: SubtitleCue) => {
    if (first.origin === "pasted-start" || second.origin === "pasted-start") return false;
    const a = normalized(first), b = normalized(second);
    const gap = second.startMs - first.endMs;
    return gap >= 0 && gap <= 1000 && safeFragment(a) && safeFragment(b) && !terminal.test(a) && (/^[a-z]/u.test(b) || (/\b(?:weighs|contains)$/u.test(a) && /^\d+(?:\.\d+)?\s+(?:grams?|kilograms?|g|kg)\b/u.test(b)));
  };
  let start = selected, end = selected;
  while (start > 0 && canJoin(cues[start - 1], cues[start])) {
    if (end - start + 1 >= 3) return;
    start--;
  }
  while (end + 1 < cues.length && canJoin(cues[end], cues[end + 1])) {
    if (end - start + 1 >= 3) return;
    end++;
  }
  if (start === end || !/^[A-Z]/u.test(normalized(cues[start])) || !terminal.test(normalized(cues[end])) ||
      cues[end].endMs - cues[start].startMs > 18000) return;
  const text = cues.slice(start, end + 1).map(normalized).join(" ");
  if (text.length > 240) return;
  return { text, cueCount: end - start + 1, cueIds: cues.slice(start, end + 1).map(cue => cue.id) };
}


// Only immediate timed neighbours with a small non-overlapping gap. Never use
// the entire transcript to resolve a local word sense. Long or distant cues
// abstain instead of becoming unrelated evidence.
export function adjacentSubtitleContext(cues: readonly SubtitleCue[], cueId: string): string[] {
  const index=cues.findIndex(cue=>cue.id===cueId);
  if(index<0) return [];
  const cue=cues[index], before=cues[index-1], after=cues[index+1];
  if (cue.origin === "pasted-start") return [];
  return [
    before && before.origin !== "pasted-start" && cue.startMs-before.endMs>=0 && cue.startMs-before.endMs<=1500 ? before : undefined,
    after && after.origin !== "pasted-start" && after.startMs-cue.endMs>=0 && after.startMs-cue.endMs<=1500 ? after : undefined,
  ].flatMap(item=>item && item.text.length<=240 && item.text.trim() ? [item.text.trim()] : []);
}


export type StudySentenceContext = { text: string; cueCount: number; cueIds: string[]; studyOnly?: true };

// Mixed sentence boundaries are common in real captions. Never add these
// partial-edge spans to joinedCaptionGroups: their time alignment is unknown.
// Offer context only when one complete sentence contains the *entire*
// selected cue, and at least one other cue is partially included.
export function buildStudySentenceContext(cues: readonly SubtitleCue[], selectedId: string): StudySentenceContext | undefined {
  const whole = buildCompleteSentenceContext(cues, selectedId);
  if (whole) return whole;
  const selected = cues.findIndex(cue => cue.id === selectedId);
  if (selected < 0 || typeof Intl.Segmenter !== "function") return;
  const normalize = (cue: SubtitleCue) => cue.text.replace(/\s+/g, " ").trim();
  const safeCue = (cue: SubtitleCue) => cue.origin !== "pasted-start" &&
    !!normalize(cue) && !/[[\]<>]|^(?:[-–—]|>>)|\.{2,}|…/u.test(normalize(cue)) && !/\n\s*(?:[-–—]|>>)/u.test(cue.text);
  // A period after a short title, initial, or dotted abbreviation is not
  // reliable sentence-boundary evidence (e.g. Dr., U.S., p.m.).
  const definiteEnd = (text: string) => /[.!?]["'”’)]?$/u.test(text) &&
    !/(?:\b(?:mr|mrs|ms|dr|prof|sr|jr|st|vs|etc|fig|no|approx|inc|dept|rev|vol|ed)|\b[A-Za-z]|\b(?:[A-Za-z]\.)+[A-Za-z])\.$/iu.test(text.replace(/["'”’)]$/u, ""));
  const matches = new Map<string, StudySentenceContext>();
  for (let start = Math.max(0, selected - 2); start <= selected; start++) {
    for (let end = selected; end < Math.min(cues.length, start + 3); end++) {
      if (end === start || cues[end].endMs - cues[start].startMs > 18000) continue;
      const span = cues.slice(start, end + 1);
      if (!span.every((cue, i) => safeCue(cue) && (!i ||
          (cue.startMs >= span[i - 1].endMs && cue.startMs - span[i - 1].endMs <= 1000)))) continue;
      let text = "";
      const positions = span.map(cue => {
        if (text) text += " ";
        const from = text.length;
        text += normalize(cue);
        return { id: cue.id, from, to: text.length };
      });
      const chosen = positions[selected - start];
      const segments = [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(text)];
      for (let i = 0; i < segments.length; i++) {
        const segment = segments[i], source = segment.segment.trim();
        const from = segment.index + segment.segment.length - segment.segment.trimStart().length;
        const to = from + source.length;
        if (from > chosen.from || to < chosen.to || source.length > 240 ||
            !/^[A-Z]/u.test(source) || !definiteEnd(source)) continue;
        const touched = positions.filter(pos => pos.from < to && pos.to > from);
        if (touched.length < 2) continue;
        const partialStart = from > touched[0].from;
        const partialEnd = to < touched.at(-1)!.to;
        if (!partialStart && !partialEnd) continue;
        // For each partial edge demand an explicit, unambiguous separator.
        if (partialStart && (!i || !definiteEnd(segments[i - 1].segment.trim()))) continue;
        if (partialEnd && (!segments[i + 1] || !/^[A-Z]/u.test(segments[i + 1].segment.trim()))) continue;
        // Reject a leading capital from the first window when the preceding
        // timed cue could be a continuation. Do not invent sentence starts.
        if (!partialStart && touched[0].id === span[0].id && start > 0) {
          const previous = cues[start - 1];
          if (previous.origin !== "pasted-start" && cues[start].startMs - previous.endMs <= 1000 &&
              !definiteEnd(normalize(previous))) continue;
        }
        const cueIds = touched.map(pos => pos.id);
        matches.set(JSON.stringify([source, cueIds]), { text: source, cueCount: cueIds.length, cueIds, studyOnly: true });
      }
    }
  }
  // If the bounded windows disagree, the learner retains the original cue.
  return matches.size === 1 ? matches.values().next().value : undefined;
}
