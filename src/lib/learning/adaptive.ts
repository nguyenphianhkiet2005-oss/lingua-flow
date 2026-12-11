import type { ReviewState } from "./scheduling";

export type LearningMemory = { completedLessonIds: string[]; masteredVocabularyIds: string[]; weakVocabularyIds: string[]; preferredSubjects: string[]; lastActiveAt?: string };
export type AdaptiveCandidate = { id: string; subject: string; level?: string; reviewState?: ReviewState };

export function createLearningMemory(): LearningMemory {
  return { completedLessonIds: [], masteredVocabularyIds: [], weakVocabularyIds: [], preferredSubjects: [] };
}

export function recommendAdaptiveItems(candidates: readonly AdaptiveCandidate[], memory: LearningMemory, limit = 7): AdaptiveCandidate[] {
  return [...candidates].sort((left, right) => {
    const dueWeight = (item: AdaptiveCandidate) => !item.reviewState || item.reviewState.dueAt <= new Date().toISOString() ? 0 : 1;
    const weakWeight = (item: AdaptiveCandidate) => memory.weakVocabularyIds.includes(item.id) ? -2 : 0;
    const subjectWeight = (item: AdaptiveCandidate) => memory.preferredSubjects.includes(item.subject) ? -1 : 0;
    return dueWeight(left) - dueWeight(right) + weakWeight(left) - weakWeight(right) + subjectWeight(left) - subjectWeight(right);
  }).slice(0, limit);
}

export function mergeLearningMemory(previous: LearningMemory, update: Partial<LearningMemory>): LearningMemory {
  return {
    completedLessonIds: [...new Set([...previous.completedLessonIds, ...(update.completedLessonIds ?? [])])],
    masteredVocabularyIds: [...new Set([...previous.masteredVocabularyIds, ...(update.masteredVocabularyIds ?? [])])],
    weakVocabularyIds: [...new Set(update.weakVocabularyIds ?? previous.weakVocabularyIds)],
    preferredSubjects: [...new Set(update.preferredSubjects ?? previous.preferredSubjects)],
    lastActiveAt: update.lastActiveAt ?? previous.lastActiveAt,
  };
}
