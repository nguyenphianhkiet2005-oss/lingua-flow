export type UUID = string;
export type Timestamp = string;
export type Difficulty = "beginner" | "intermediate" | "advanced";
export type SubtitleMode = "both" | "original_only" | "translation_only";
export type SubtitlePosition = "top" | "middle" | "bottom";
export type ThemePreference = "light" | "dark" | "system";
export type VideoStatus = "draft" | "published" | "archived";
export type SubtitleKind = "original" | "translation";
export type ReviewRating = "again" | "hard" | "good" | "easy";
export type SubscriptionStatus =
  | "free"
  | "trialing"
  | "active"
  | "past_due"
  | "canceled"
  | "incomplete";

export interface TimestampedRow {
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface LanguageRow extends TimestampedRow {
  id: UUID;
  code: string;
  name: string;
  native_name: string;
  direction: "ltr" | "rtl";
  is_enabled: boolean;
}

export interface ProfileRow extends TimestampedRow {
  id: UUID;
  display_name: string;
  avatar_url: string | null;
  native_language_id: UUID | null;
  learning_language_id: UUID | null;
  interface_language_id: UUID | null;
  subtitle_mode: SubtitleMode;
  subtitle_position: SubtitlePosition;
  original_subtitle_size: number;
  translation_subtitle_size: number;
  theme: ThemePreference;
  playback_speed: number;
  notifications_enabled: boolean;
}

export interface VideoRow extends TimestampedRow {
  id: UUID;
  created_by: UUID | null;
  title: string;
  description: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  source_name: string | null;
  source_language_id: UUID;
  target_language_id: UUID;
  duration_seconds: number | null;
  difficulty: Difficulty;
  status: VideoStatus;
  published_at: Timestamp | null;
}

export interface SubtitleRow extends TimestampedRow {
  id: UUID;
  video_id: UUID;
  user_id: UUID | null;
  language_id: UUID;
  kind: SubtitleKind;
  line_number: number;
  start_ms: number;
  end_ms: number;
  text: string;
}

export interface VocabularyRow extends TimestampedRow {
  id: UUID;
  user_id: UUID;
  word: string;
  translation: string;
  pronunciation: string | null;
  part_of_speech: string | null;
  meaning: string | null;
  example: string | null;
  example_translation: string | null;
  source_name: string | null;
  source_language_id: UUID;
  target_language_id: UUID | null;
  source_video_id: UUID | null;
  source_subtitle_id: UUID | null;
  difficulty: Difficulty;
  is_learned: boolean;
  is_difficult: boolean;
  saved_at: Timestamp;
}

export interface LearningSessionRow extends TimestampedRow {
  id: UUID;
  user_id: UUID;
  video_id: UUID | null;
  source_language_id: UUID | null;
  target_language_id: UUID | null;
  started_at: Timestamp;
  ended_at: Timestamp | null;
  duration_seconds: number;
  words_learned: number;
}

export interface LearningProgressRow extends TimestampedRow {
  id: UUID;
  user_id: UUID;
  video_id: UUID;
  position_ms: number;
  completion_percent: number;
  completed_at: Timestamp | null;
  last_watched_at: Timestamp;
}

export interface FlashcardReviewRow extends TimestampedRow {
  id: UUID;
  user_id: UUID;
  vocabulary_id: UUID;
  rating: ReviewRating;
  reviewed_at: Timestamp;
  response_time_ms: number | null;
}

export interface SubscriptionRow extends TimestampedRow {
  id: UUID;
  user_id: UUID;
  provider: "stripe" | "manual";
  provider_customer_id: string | null;
  provider_subscription_id: string | null;
  plan_code: string;
  status: SubscriptionStatus;
  current_period_start: Timestamp | null;
  current_period_end: Timestamp | null;
  cancel_at_period_end: boolean;
}

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type OptionalGenerated<T, Generated extends keyof T> =
  Omit<T, Generated> & Partial<Pick<T, Generated>>;

export interface Database {
  public: {
    Tables: {
      languages: Table<
        LanguageRow,
        OptionalGenerated<LanguageRow, "id" | "direction" | "is_enabled" | "created_at" | "updated_at">
      >;
      profiles: Table<
        ProfileRow,
        OptionalGenerated<ProfileRow, "display_name" | "avatar_url" | "native_language_id" | "learning_language_id" | "interface_language_id" | "subtitle_mode" | "subtitle_position" | "original_subtitle_size" | "translation_subtitle_size" | "theme" | "playback_speed" | "notifications_enabled" | "created_at" | "updated_at">
      >;
      videos: Table<
        VideoRow,
        OptionalGenerated<VideoRow, "id" | "created_by" | "description" | "video_url" | "thumbnail_url" | "source_name" | "duration_seconds" | "difficulty" | "status" | "published_at" | "created_at" | "updated_at">
      >;
      subtitles: Table<
        SubtitleRow,
        OptionalGenerated<SubtitleRow, "id" | "user_id" | "kind" | "created_at" | "updated_at">
      >;
      vocabulary: Table<
        VocabularyRow,
        OptionalGenerated<VocabularyRow, "id" | "pronunciation" | "part_of_speech" | "meaning" | "example" | "example_translation" | "source_name" | "target_language_id" | "source_video_id" | "source_subtitle_id" | "difficulty" | "is_learned" | "is_difficult" | "saved_at" | "created_at" | "updated_at">
      >;
      learning_sessions: Table<
        LearningSessionRow,
        OptionalGenerated<LearningSessionRow, "id" | "video_id" | "source_language_id" | "target_language_id" | "started_at" | "ended_at" | "duration_seconds" | "words_learned" | "created_at" | "updated_at">
      >;
      learning_progress: Table<
        LearningProgressRow,
        OptionalGenerated<LearningProgressRow, "id" | "position_ms" | "completion_percent" | "completed_at" | "last_watched_at" | "created_at" | "updated_at">
      >;
      flashcard_reviews: Table<
        FlashcardReviewRow,
        OptionalGenerated<FlashcardReviewRow, "id" | "reviewed_at" | "response_time_ms" | "created_at" | "updated_at">
      >;
      subscriptions: Table<
        SubscriptionRow,
        OptionalGenerated<SubscriptionRow, "id" | "provider_customer_id" | "provider_subscription_id" | "status" | "current_period_start" | "current_period_end" | "cancel_at_period_end" | "created_at" | "updated_at">
      >;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
