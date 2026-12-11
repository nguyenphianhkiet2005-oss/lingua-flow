import { getStoreRecord, putStoreRecord } from "../storage/indexedDb";
import type { LearnerProgress } from "./types";

type ProgressRecord = LearnerProgress & { id: string; ownerScope: string; schemaVersion: 1; [key: string]: unknown };
const progressKey = (learnerId: string, lessonId: string) => `${learnerId}:${lessonId}`;

function toRecord(progress: LearnerProgress): ProgressRecord {
  return { ...progress, id: progressKey(progress.learnerId, progress.lessonId), ownerScope: progress.learnerId, schemaVersion: 1 };
}

function fromRecord(record: ProgressRecord): LearnerProgress {
  const { id, ownerScope, schemaVersion, ...progress } = record;
  void id;
  void ownerScope;
  void schemaVersion;
  return progress;
}

export async function saveLearnerProgress(progress: LearnerProgress): Promise<void> {
  await putStoreRecord("learning_progress", toRecord(progress));
}

export async function loadLearnerProgress(learnerId: string, lessonId: string): Promise<LearnerProgress | undefined> {
  const record = await getStoreRecord<ProgressRecord>("learning_progress", progressKey(learnerId, lessonId));
  return record ? fromRecord(record) : undefined;
}
