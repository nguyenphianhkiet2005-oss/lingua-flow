import { isSupportedLanguage } from "./languages.ts";

export type ValidationIssue = {
  path: string;
  message: string;
};

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; issues: ValidationIssue[] };

export type SubtitleCueInput = {
  startMs: number;
  endMs: number;
  text: string;
};

export function validateSubtitleCue(cue: SubtitleCueInput, path = "cue"): ValidationResult<SubtitleCueInput> {
  const issues: ValidationIssue[] = [];
  if (!Number.isInteger(cue.startMs) || cue.startMs < 0) {
    issues.push({ path: path + ".startMs", message: "Start time must be a non-negative integer." });
  }
  if (!Number.isInteger(cue.endMs) || cue.endMs <= cue.startMs) {
    issues.push({ path: path + ".endMs", message: "End time must be greater than start time." });
  }
  if (!cue.text.trim()) {
    issues.push({ path: path + ".text", message: "Cue text cannot be empty." });
  }
  return issues.length ? { ok: false, issues } : { ok: true, value: cue };
}

export function validateLanguageRoles(roles: {
  interfaceLanguage: string;
  nativeLanguage: string;
  sourceLanguage: string;
  targetLanguage: string;
  explanationLanguage: string;
}): ValidationResult<typeof roles> {
  const issues: ValidationIssue[] = [];
  for (const [role, language] of Object.entries(roles)) {
    if (!isSupportedLanguage(language, true)) {
      issues.push({ path: role, message: "Unsupported language code: " + language });
    }
  }
  return issues.length ? { ok: false, issues } : { ok: true, value: roles };
}
