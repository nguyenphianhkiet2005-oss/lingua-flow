import type { ReviewRating, ReviewState } from "../../lib/learning/scheduling";

export type VocabularyItem = {
  id: string;
  word: string;
  translation: string;
  translationOrigin?: "local-model" | "learner" | "sample" | "glossary";
  targetLanguage?: string;
  pronunciation: string;
  partOfSpeech: string;
  meaning: string;
  example: string;
  exampleTranslation: string;
  source: string;
  lessonId?: string;
  sourceCueId?: string;
  language: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  dateSaved: string;
  learned?: boolean;
  difficult?: boolean;
  isSample?: boolean;
  reviewState?: ReviewState;
};

export type LearningSession = {
  id: string;
  title: string;
  source: string;
  languagePair: string;
  watchedAt: string;
  durationMinutes: number;
  wordsLearned: number;
  isSample?: boolean;
  startedAt?: string;
  endedAt?: string;
};

export type ReviewEvent = {
  id: string;
  vocabularyId?: string;
  itemId?: string;
  itemType?: "vocabulary" | "sentence";
  rating: ReviewRating;
  reviewedAt: string;
};

export type SavedSentence = {
  id: string;
  sourceText: string;
  translation: string;
  translationOrigin?: "local-model" | "local-rule" | "learner" | "sample";
  source: string;
  language: string;
  targetLanguage: string;
  savedAt: string;
  sourceCueId?: string;
  lessonId?: string;
  reviewedAt?: string;
  reviewCount?: number;
  reviewState?: ReviewState;
};

type GradedPracticeResult = {
  id: string;
  sentence: string;
  questionIndex: number;
  activity?: "listening-dictation";
  sourceCueId?: string;
  question?: string;
  selectedAnswerText?: string;
  correctAnswerText?: string;
  lessonId?: string;
  sourceLanguage?: string;
  explanationLanguage?: string;
  selectedAnswer: number;
  correctAnswer: number;
  isCorrect: boolean;
  answeredAt: string;
};

export type SpeakingPracticeResult = {
  id: string;
  activity: "speaking-shadowing";
  sentence: string;
  sourceCueId: string;
  lessonId?: string;
  sourceLanguage: string;
  explanationLanguage: string;
  recordingDurationMs: number;
  selfAssessment: "repeat" | "satisfied";
  recognizedText?: string;
  answeredAt: string;
};

export type PracticeResult = GradedPracticeResult | SpeakingPracticeResult;

export type DailyGoalSettings = {
  dailyReviewTarget: number;
};

export type LinguaSettings = {
  name: string;
  email: string;
  nativeLanguage: string;
  learningLanguage: string;
  interfaceLanguage: string;
  sourceLanguage: string;
  targetLanguage: string;
  explanationLanguage: string;
  subtitleMode: "Both" | "Original only" | "Translation only" | "Original" | "Translated" | "Bilingual" | "Adaptive" | "Off";
  subtitlePosition: "Top" | "Middle" | "Bottom";
  originalSubtitleSize: number;
  translationSubtitleSize: number;
  theme: "Light" | "Dark" | "System";
  playbackSpeed: number;
  notifications: boolean;
};

export const initialSettings: LinguaSettings = {
  name: "Alex Nguyen",
  email: "alex@example.com",
  nativeLanguage: "Vietnamese",
  learningLanguage: "English",
  interfaceLanguage: "English",
  sourceLanguage: "English",
  targetLanguage: "Vietnamese",
  explanationLanguage: "Vietnamese",
  subtitleMode: "Both",
  subtitlePosition: "Bottom",
  originalSubtitleSize: 24,
  translationSubtitleSize: 18,
  theme: "System",
  playbackSpeed: 1,
  notifications: true,
};

export const STORAGE_KEYS = {
  vocabulary: "linguaflow:vocabulary",
  settings: "linguaflow:settings",
  history: "linguaflow:history",
  reviewEvents: "linguaflow:review-events",
  savedSentences: "linguaflow:saved-sentences",
  practiceResults: "linguaflow:practice-results",
  dailyGoal: "linguaflow:daily-goal",
} as const;

export const initialSavedSentences: SavedSentence[] = [];
export const initialDailyGoal: DailyGoalSettings = { dailyReviewTarget: 10 };

export const languages = [
  "English",
  "Vietnamese",
  "Japanese",
  "Korean",
  "Chinese (Simplified)",
  "Chinese (Traditional)",
  "Spanish",
  "French",
  "German",
] as const;

export const initialVocabulary: VocabularyItem[] = [
  {
    id: "come-this-far",
    word: "come this far",
    translation: "Đi được xa đến mức này",
    pronunciation: "/kʌm ðɪs fɑːr/",
    partOfSpeech: "Phrasal verb",
    meaning: "To reach a particular level of progress or achievement.",
    example: "You have come so far.",
    exampleTranslation: "Bạn đã tiến bộ rất nhiều.",
    source: "The Power of Consistency",
    language: "English",
    difficulty: "Intermediate",
    dateSaved: "Today",
    isSample: true,
  },
  {
    id: "resilience",
    word: "resilience",
    translation: "Khả năng phục hồi",
    pronunciation: "/rɪˈzɪliəns/",
    partOfSpeech: "Noun",
    meaning: "The ability to recover quickly after difficulty.",
    example: "She showed great resilience.",
    exampleTranslation: "Cô ấy thể hiện khả năng phục hồi tuyệt vời.",
    source: "Building Inner Strength",
    language: "English",
    difficulty: "Advanced",
    dateSaved: "Yesterday",
    isSample: true,
  },
  {
    id: "breakthrough",
    word: "breakthrough",
    translation: "Bước đột phá",
    pronunciation: "/ˈbreɪkθruː/",
    partOfSpeech: "Noun",
    meaning: "An important discovery or success.",
    example: "The team achieved a scientific breakthrough.",
    exampleTranslation: "Nhóm đã đạt được một bước đột phá khoa học.",
    source: "How Ideas Spread",
    language: "English",
    difficulty: "Intermediate",
    dateSaved: "Dec 5",
    isSample: true,
  },
  {
    id: "incredibly",
    word: "incredibly",
    translation: "Đáng kinh ngạc",
    pronunciation: "/ɪnˈkredəbli/",
    partOfSpeech: "Adverb",
    meaning: "To an unusually great degree; extremely.",
    example: "The view was incredibly beautiful.",
    exampleTranslation: "Khung cảnh đẹp đến kinh ngạc.",
    source: "Everyday Conversations",
    language: "English",
    difficulty: "Beginner",
    dateSaved: "Dec 4",
    isSample: true,
  },
  {
    id: "look-forward-to",
    word: "look forward to",
    translation: "Mong chờ, háo hức",
    pronunciation: "/lʊk ˈfɔːrwərd tuː/",
    partOfSpeech: "Phrase",
    meaning: "To feel pleased and excited about something that is going to happen.",
    example: "I'm looking forward to meeting you.",
    exampleTranslation: "Tôi rất mong được gặp bạn.",
    source: "Meeting New People",
    language: "English",
    difficulty: "Intermediate",
    dateSaved: "Dec 3",
    isSample: true,
  },
];

export const initialHistory: LearningSession[] = [
  {
    id: "session-consistency",
    title: "The Power of Consistency",
    source: "LinguaFlow Demo",
    languagePair: "English → Vietnamese",
    watchedAt: "Today, 9:30 AM",
    durationMinutes: 18,
    wordsLearned: 8,
    isSample: true,
  },
  {
    id: "session-leaders",
    title: "How Great Leaders Inspire Action",
    source: "LinguaFlow Demo",
    languagePair: "English → Vietnamese",
    watchedAt: "Yesterday, 7:15 PM",
    durationMinutes: 26,
    wordsLearned: 14,
    isSample: true,
  },
  {
    id: "session-memory",
    title: "Why We Remember Certain Moments",
    source: "LinguaFlow Demo",
    languagePair: "English → Japanese",
    watchedAt: "Dec 5, 6:40 PM",
    durationMinutes: 12,
    wordsLearned: 6,
    isSample: true,
  },
];
