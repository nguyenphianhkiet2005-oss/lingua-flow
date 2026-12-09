export type LanguageDirection = "ltr" | "rtl";

export type LanguageDefinition = {
  code: string;
  name: string;
  nativeName: string;
  direction: LanguageDirection;
  enabled: boolean;
};

export const LANGUAGE_CATALOG: readonly LanguageDefinition[] = [
  { code: "en", name: "English", nativeName: "English", direction: "ltr", enabled: true },
  { code: "vi", name: "Vietnamese", nativeName: "Tiếng Việt", direction: "ltr", enabled: true },
  { code: "ja", name: "Japanese", nativeName: "日本語", direction: "ltr", enabled: true },
  { code: "ko", name: "Korean", nativeName: "한국어", direction: "ltr", enabled: true },
  { code: "zh-Hans", name: "Chinese (Simplified)", nativeName: "简体中文", direction: "ltr", enabled: true },
  { code: "zh-Hant", name: "Chinese (Traditional)", nativeName: "繁體中文", direction: "ltr", enabled: true },
  { code: "es", name: "Spanish", nativeName: "Español", direction: "ltr", enabled: true },
  { code: "fr", name: "French", nativeName: "Français", direction: "ltr", enabled: true },
  { code: "de", name: "German", nativeName: "Deutsch", direction: "ltr", enabled: true },
  { code: "ar", name: "Arabic", nativeName: "العربية", direction: "rtl", enabled: false },
] as const;

export type LanguageRoleSettings = {
  interfaceLanguage: string;
  nativeLanguage: string;
  sourceLanguage: string;
  targetLanguage: string;
  explanationLanguage: string;
};

export function getLanguage(code: string): LanguageDefinition | undefined {
  return LANGUAGE_CATALOG.find((language) => language.code === code);
}

export function isSupportedLanguage(code: string, includePlanned = false): boolean {
  const language = getLanguage(code);
  return Boolean(language && (language.enabled || includePlanned));
}

export function getLanguageDirection(code: string): LanguageDirection {
  return getLanguage(code)?.direction ?? "ltr";
}
