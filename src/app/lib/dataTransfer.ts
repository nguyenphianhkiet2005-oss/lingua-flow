import type { DailyGoalSettings, LearningSession, LinguaSettings, PracticeResult, ReviewEvent, SavedSentence, VocabularyItem } from "./demoData";

import { parsePortableLessons, type PortableLesson } from "./lessonBackup.ts";

export const DATA_EXPORT_VERSION = 1;

export type LinguaFlowExport = {
  app: "linguaflow";
  version: typeof DATA_EXPORT_VERSION;
  exportedAt: string;
  data: {
    vocabulary: VocabularyItem[];
    history: LearningSession[];
    reviewEvents: ReviewEvent[];
    savedSentences: SavedSentence[];
    practiceResults: PracticeResult[];
    settings: LinguaSettings;
    dailyGoal: DailyGoalSettings;
    /** Optional in version 1: older backups contain no transcript records. */
    portableLessons?: PortableLesson[];
  };
};

export function createDataExport(
  vocabulary: VocabularyItem[],
  history: LearningSession[],
  reviewEvents: ReviewEvent[],
  savedSentences: SavedSentence[],
  practiceResults: PracticeResult[],
  settings: LinguaSettings,
  dailyGoal: DailyGoalSettings = { dailyReviewTarget: 10 },
  portableLessons?: PortableLesson[],
): LinguaFlowExport {
  return {
    app: "linguaflow",
    version: DATA_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    data: { vocabulary, history, reviewEvents, savedSentences, practiceResults, settings, dailyGoal, ...(portableLessons !== undefined ? { portableLessons: parsePortableLessons(portableLessons) } : {}) },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function parseDataImport(value: unknown): LinguaFlowExport {
  if (!isRecord(value) || value.app !== "linguaflow" || value.version !== DATA_EXPORT_VERSION || !isRecord(value.data)) {
    throw new Error("This file is not a supported LinguaFlow export.");
  }

  const { vocabulary, history, reviewEvents, savedSentences, practiceResults, settings, dailyGoal, portableLessons } = value.data;
  if (!Array.isArray(vocabulary) || !Array.isArray(history) || !isRecord(settings)) {
    throw new Error("The LinguaFlow export is missing required data sections.");
  }

  return {
    app: "linguaflow",
    version: DATA_EXPORT_VERSION,
    exportedAt: typeof value.exportedAt === "string" ? value.exportedAt : new Date().toISOString(),
    data: {
      vocabulary: vocabulary as VocabularyItem[],
      history: history as LearningSession[],
      reviewEvents: (Array.isArray(reviewEvents) ? reviewEvents : []) as ReviewEvent[],
      savedSentences: (Array.isArray(savedSentences) ? savedSentences : []) as SavedSentence[],
      practiceResults: (Array.isArray(practiceResults) ? practiceResults : []) as PracticeResult[],
      settings: settings as unknown as LinguaSettings,
      ...(portableLessons !== undefined ? { portableLessons: parsePortableLessons(portableLessons) } : {}),
      dailyGoal: isRecord(dailyGoal) && typeof dailyGoal.dailyReviewTarget === "number"
        ? { dailyReviewTarget: Math.max(1, Math.min(100, Math.round(dailyGoal.dailyReviewTarget))) }
        : { dailyReviewTarget: 10 },
    },
  };
}
