import type { SubtitleCue } from "../media/subtitles";

export type VideoSummarySection = { cue: SubtitleCue; summary: string };

export function videoSummaryInputs(cues: readonly SubtitleCue[]): Array<{ cue: SubtitleCue; text: string }> {
  const speech = cues.filter(({ normalizedText }) => {
    const text = normalizedText.trim();
    return !!text && !/^\[[^\]]+\]$/.test(text);
  }).sort((a, b) => a.startMs - b.startMs);
  if (!speech.length) return [];
  const duration = speech[speech.length - 1].startMs - speech[0].startMs;
  const groupCount = duration < 30000 ? 1 : Math.min(4, Math.ceil(duration / 90000) + 1);
  const windowMs = (duration + 1) / groupCount;
  const groups = Array.from({ length: groupCount }, () => [] as SubtitleCue[]);
  for (const cue of speech) groups[Math.floor((cue.startMs - speech[0].startMs) / windowMs)].push(cue);
  return groups.flatMap((group) => {
    if (group.length === 0) return [];
    const count = Math.min(group.length, 9);
    const excerpts = Array.from({ length: count }, (_, index) =>
      group[Math.floor(index * (group.length - 1) / Math.max(1, count - 1))].normalizedText.trim().slice(0, 120));
    return [{ cue: group[0], text: excerpts.join(" ") }];
  });
}

export async function summarizeVideoLocally(
  inputs: ReturnType<typeof videoSummaryInputs>,
  onSection: (section: VideoSummarySection) => void,
): Promise<void> {
  const { pipeline } = await import("@huggingface/transformers");
  const model = await pipeline("text2text-generation", "Xenova/t5-small", { device: "wasm", dtype: "q8" });
  try {
    for (const section of inputs) {
      const output = await model(`summarize: ${section.text}`, { max_new_tokens: 72, num_beams: 2, do_sample: false });
      const summary = (Array.isArray(output) ? output[0]?.generated_text : undefined)?.trim();
      if (summary) onSection({ cue: section.cue, summary });
    }
  } finally {
    await model.dispose();
  }
}
