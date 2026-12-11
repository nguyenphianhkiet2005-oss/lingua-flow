/** Content contracts for original, reviewable Dual Mastery lessons. */
export type ContentReviewStatus = "approved" | "pending_review" | "rejected" | "withdrawn";
export type ContentDifficulty = "beginner" | "intermediate" | "advanced";
export type ObjectiveDomain = "language" | "subject";
export type CEFRLevel = "A0" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export type LearningSystem = "general_english" | "professional_english" | "world_knowledge" | "daily_news";
export type AvailabilityStatus = "available" | "coming_soon";

export interface LanguageObjective {
  id: string;
  language: string;
  skill: "vocabulary" | "grammar" | "reading" | "listening" | "speaking" | "writing";
  description: string;
  evidence: string;
}

export interface SubjectObjective {
  id: string;
  subject: string;
  description: string;
  evidence: string;
}

export interface ContentLicense {
  spdxId: string;
  name: string;
  url: string;
  attributionRequired: boolean;
  attributionText?: string;
  rightsHolder: string;
}

export interface SourceReference {
  id: string;
  url: string;
  title: string;
  publisher: string;
  accessedAt: string;
  rightsStatement: string;
  license?: ContentLicense;
}

export interface ContentPassport {
  id: string;
  contentId: string;
  status: ContentReviewStatus;
  sourceReferences: SourceReference[];
  rightsGranted: string;
  attributionText?: string;
  reviewerId?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  aiGeneratedSuggestion?: boolean;
}

export interface Exercise {
  id: string;
  objectiveIds?: string[];
  domain: ObjectiveDomain;
  prompt: string;
  type: "multiple_choice" | "short_answer" | "true_false";
  choices?: string[];
  answer: string;
  acceptedAnswers?: string[];
  explanation: string;
  distractorExplanations?: Record<string, string>;
  required?: boolean;
  difficulty?: CEFRLevel;
}

export interface VocabularyEntry {
  term: string;
  translation: string;
  pronunciation: string;
  example: string;
}

export interface Lesson {
  id: string;
  version: number;
  title: string;
  subject: string;
  difficulty: ContentDifficulty;
  level?: CEFRLevel;
  system?: LearningSystem;
  courseId?: string;
  unitId?: string;
  prerequisites?: string[];
  estimatedMinutes: number;
  languageObjectives: LanguageObjective[];
  subjectObjectives: SubjectObjective[];
  originalContent: string;
  vietnameseExplanation?: string;
  vocabularyEntries?: VocabularyEntry[];
  pronunciationGuide?: string;
  grammarNotes?: string;
  sentenceStructure?: string;
  practicalExamples?: string[];
  realWorldApplication?: string;
  reviewActivities?: string[];
  exercises: Exercise[];
  sourceReferences: SourceReference[];
  contentPassport: ContentPassport;
  reviewStatus: ContentReviewStatus;
}

export interface Unit {
  id: string;
  version: number;
  title: string;
  courseId: string;
  lessons: Lesson[];
}

export interface Course {
  id: string;
  version: number;
  title: string;
  description: string;
  subject: string;
  language: string;
  units: Unit[];
  system?: LearningSystem;
  levelRange?: CEFRLevel[];
  status?: AvailabilityStatus;
  careerTags?: string[];
}

export interface ReviewStatus {
  state: "new" | "learning" | "review" | "mastered";
  dueAt: string;
  intervalDays: number;
  repetitions: number;
}

export interface MasteryEvidence {
  objectiveId: string;
  domain: ObjectiveDomain;
  exerciseIds: string[];
  correct: number;
  attempted: number;
  observedAt: string;
  notes?: string;
  attemptId?: string;
  confidence?: "insufficient" | "limited" | "moderate" | "strong";
  evidenceCoverage?: number;
}

export interface LearnerProgress {
  learnerId: string;
  lessonId: string;
  startedAt: string;
  updatedAt: string;
  completedExerciseIds: string[];
  reviewStatuses: Record<string, ReviewStatus>;
  masteryEvidence: MasteryEvidence[];
}
