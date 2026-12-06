export type VocabularyItem = {
  id: string;
  word: string;
  translation: string;
  pronunciation: string;
  partOfSpeech: string;
  meaning: string;
  example: string;
  exampleTranslation: string;
  source: string;
  language: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  dateSaved: string;
  learned?: boolean;
  difficult?: boolean;
};

export type LearningSession = {
  id: string;
  title: string;
  source: string;
  languagePair: string;
  watchedAt: string;
  durationMinutes: number;
  wordsLearned: number;
};

export type LinguaSettings = {
  name: string;
  email: string;
  nativeLanguage: string;
  learningLanguage: string;
  interfaceLanguage: string;
  subtitleMode: "Both" | "Original only" | "Translation only";
  subtitlePosition: "Top" | "Middle" | "Bottom";
  originalSubtitleSize: number;
  translationSubtitleSize: number;
  theme: "Light" | "Dark";
  playbackSpeed: number;
  notifications: boolean;
};

export const initialSettings: LinguaSettings = {
  name: "Alex Nguyen",
  email: "alex@example.com",
  nativeLanguage: "Vietnamese",
  learningLanguage: "English",
  interfaceLanguage: "English",
  subtitleMode: "Both",
  subtitlePosition: "Bottom",
  originalSubtitleSize: 24,
  translationSubtitleSize: 18,
  theme: "Light",
  playbackSpeed: 1,
  notifications: true,
};

export const STORAGE_KEYS = {
  vocabulary: "linguaflow:vocabulary",
  settings: "linguaflow:settings",
  history: "linguaflow:history",
} as const;

export const languages = [
  "English",
  "Vietnamese",
  "Japanese",
  "Korean",
  "Chinese",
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
  },
  {
    id: "session-leaders",
    title: "How Great Leaders Inspire Action",
    source: "LinguaFlow Demo",
    languagePair: "English → Vietnamese",
    watchedAt: "Yesterday, 7:15 PM",
    durationMinutes: 26,
    wordsLearned: 14,
  },
  {
    id: "session-memory",
    title: "Why We Remember Certain Moments",
    source: "LinguaFlow Demo",
    languagePair: "English → Japanese",
    watchedAt: "Dec 5, 6:40 PM",
    durationMinutes: 12,
    wordsLearned: 6,
  },
];
