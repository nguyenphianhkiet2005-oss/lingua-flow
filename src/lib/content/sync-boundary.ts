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
  if (!local.lessonId.trim()) conflicts.push("Local progress must identify a lesson.");
  if (remote && !remote.lessonId.trim()) conflicts.push("Remote progress must identify a lesson.");
  if (remote && remote.lessonId !== local.lessonId) conflicts.push("Progress records refer to different lessons.");
  if (remote && (!Number.isFinite(Date.parse(local.updatedAt)) || !Number.isFinite(Date.parse(remote.updatedAt)))) conflicts.push("Progress timestamps must be valid ISO dates.");
  if (remote && remote.updatedAt !== local.updatedAt && remote.completedExerciseIds.some((id) => !local.completedExerciseIds.includes(id))) conflicts.push("Remote progress contains exercises not present locally.");
  return { consent, local, remote, conflicts, uploadAllowed: consent === "granted" && conflicts.length === 0 };
}

export function mergeProgressAfterConfirmation(local: LearnerProgress, remote: LearnerProgress | undefined): LearnerProgress {
  if (!remote) return local;
  if (local.lessonId !== remote.lessonId) throw new Error("Cannot merge progress from different lessons.");
  if (!Number.isFinite(Date.parse(local.updatedAt)) || !Number.isFinite(Date.parse(remote.updatedAt))) throw new Error("Cannot merge progress with invalid timestamps.");
  return {
    ...local,
    updatedAt: new Date(Math.max(Date.parse(local.updatedAt), Date.parse(remote.updatedAt))).toISOString(),
    completedExerciseIds: Array.from(new Set([...local.completedExerciseIds, ...remote.completedExerciseIds])),
    masteryEvidence: [...local.masteryEvidence, ...remote.masteryEvidence.filter((item) => !local.masteryEvidence.some((existing) => existing.objectiveId === item.objectiveId && existing.observedAt === item.observedAt))],
  };
}
