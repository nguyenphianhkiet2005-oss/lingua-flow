// Only map explicit provider tags to supported learning languages. Never guess
// a missing tag, or conflate traditional/simplified Chinese.
const languageNames: Record<string, string> = {
  en: "English", vi: "Vietnamese", ja: "Japanese", ko: "Korean",
  es: "Spanish", fr: "French", de: "German",
  "zh-cn": "Chinese (Simplified)", "zh-hans": "Chinese (Simplified)", "zh-sg": "Chinese (Simplified)",
  "zh-tw": "Chinese (Traditional)", "zh-hant": "Chinese (Traditional)", "zh-hk": "Chinese (Traditional)",
};

export function resolveCaptionLanguage(tag: unknown): string | undefined {
  if (typeof tag !== "string") return undefined;
  const value = tag.trim().toLowerCase();
  if (!/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/.test(value)) return undefined;
  if (Object.hasOwn(languageNames, value)) return languageNames[value];
  const [base, variant] = value.split("-");
  if (base === "zh") {
    const script = `zh-${variant}`;
    if (variant === "hans" || variant === "hant") return languageNames[script];
    return undefined;
  }
  return Object.hasOwn(languageNames, base) ? languageNames[base] : undefined;
}
