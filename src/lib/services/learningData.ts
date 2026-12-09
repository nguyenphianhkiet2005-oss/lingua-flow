import type {
  LearningProgressRow,
  LearningSessionRow,
  ProfileRow,
  UUID,
  VocabularyRow,
} from "@/types/database";

export type NewVocabulary = Omit<
  VocabularyRow,
  "id" | "user_id" | "created_at" | "updated_at" | "saved_at" | "is_learned" | "is_difficult"
> & {
  id?: UUID;
  saved_at?: string;
  is_learned?: boolean;
  is_difficult?: boolean;
};

export type NewLearningSession = Omit<
  LearningSessionRow,
  "id" | "user_id" | "created_at" | "updated_at" | "started_at" | "duration_seconds" | "words_learned"
> & {
  id?: UUID;
  started_at?: string;
  duration_seconds?: number;
  words_learned?: number;
};

export type LearningProgressUpdate = Pick<
  LearningProgressRow,
  "video_id" | "position_ms" | "completion_percent"
> & {
  completed_at?: string | null;
};

export type UserSettingsUpdate = Partial<
  Omit<ProfileRow, "id" | "created_at" | "updated_at">
>;

export interface LearningDataService {
  loadVocabulary(): Promise<VocabularyRow[]>;
  saveVocabulary(vocabulary: NewVocabulary): Promise<VocabularyRow>;
  deleteVocabulary(vocabularyId: UUID): Promise<void>;
  saveUserSettings(settings: UserSettingsUpdate): Promise<ProfileRow>;
  createLearningSession(session: NewLearningSession): Promise<LearningSessionRow>;
  updateLearningProgress(progress: LearningProgressUpdate): Promise<LearningProgressRow>;
  loadLearningHistory(limit?: number): Promise<LearningSessionRow[]>;
}
