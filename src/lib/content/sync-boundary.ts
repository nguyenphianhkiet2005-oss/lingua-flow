import type { LearnerProgress } from "./types";

export type SyncConsent = "not_granted" | "granted" | "revoked";

export interface SyncPreview {
  consent: SyncConsent;
  local: LearnerProgress;
  remote: LearnerProgress | undefined;
  conflicts: string[];
  uploadAllowed: boolean;
}

export function previewProgressSync(local: LearnerProgress, remote: LearnerProgress | undefined, consent: SyncConsent): SyncPreview {
  const conflicts: string[] = [];
  if (remote && remote.updatedAt !== local.updatedAt && remote.lessonId !== local.lessonId) conflicts.push("Progress records refer to different lessons.");
  if (remote && remote.updatedAt !== local.updatedAt && remote.completedExerciseIds.some((id) => !local.completedExerciseIds.includes(id))) conflicts.push("Remote progress contains exercises not present locally.");
  return { consent, local, remote, conflicts, uploadAllowed: consent === "granted" && conflicts.length === 0 };
}

export function mergeProgressAfterConfirmation(local: LearnerProgress, remote: LearnerProgress | undefined): LearnerProgress {
  if (!remote) return local;
  return {
    ...local,
    updatedAt: new Date(Math.max(Date.parse(local.updatedAt), Date.parse(remote.updatedAt))).toISOString(),
    completedExerciseIds: Array.from(new Set([...local.completedExerciseIds, ...remote.completedExerciseIds])),
    masteryEvidence: [...local.masteryEvidence, ...remote.masteryEvidence.filter((item) => !local.masteryEvidence.some((existing) => existing.objectiveId === item.objectiveId && existing.observedAt === item.observedAt))],
  };
}
