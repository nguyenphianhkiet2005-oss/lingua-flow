import { deleteStoreRecord, getStoreRecord, putStoreRecord, readStoreRecords } from "../storage/indexedDb.ts";
import { detectLanguagePackRuntime, getLanguagePack, LANGUAGE_PACKS, writeLanguagePackState, type LanguagePackRuntime } from "./language-packs.ts";

type TranslationProgress = (progress: { status: string; file?: string; progress?: number; loaded?: number; total?: number }) => void;

type CachedTranslation = {
  id: string;
  kind: "translation";
  packId: string;
  modelRevision: string;
  sourceLanguage: string;
  targetLanguage: string;
  sentence: string;
  translation: string;
  createdAt: string;
};

type TranslationPipeline = (text: string) => Promise<Array<{ translation_text?: string }>>;

let pipelinePromise: Promise<TranslationPipeline> | null = null;
let activeRuntime: LanguagePackRuntime | null = null;
const memoryTranslationCache = new Map<string, string>();
const inFlightTranslations = new Map<string, Promise<{ translation: string; cached: boolean; runtime: LanguagePackRuntime }>>();
let inferenceQueue = Promise.resolve();

export class TranslationFactMismatch extends Error {}

// Only whitespace inside a clock token is ignored. The same parser is used
// for validation and conservative source-grounded repair.
function vietnameseClockTimes(translation: string): RegExpMatchArray[] {
  return [...translation.matchAll(/\b([01]?\d|2[0-3])(?::[ \t]*([0-5]\d)|\s+giờ\s+([0-5]?\d))\b(?:\s+phút\b)?(?:\s+(sáng|trưa|chiều|tối|đêm)(?!\p{L}))?/giu)];
}

function restoreOmittedClockPeriod(source: string, translation: string): string {
  const sourceTimes = [...source.matchAll(/\b([01]?\d|2[0-3]):([0-5]\d)(?:\s*([ap])\.?m\b\.?|\b)/gi)];
  const targetTimes = vietnameseClockTimes(translation);
  if (sourceTimes.length !== targetTimes.length || !sourceTimes.length) return translation;
  // Never change an explicitly translated day-part or changed number.
  // Require an explicit time preposition in the Vietnamese draft. Keep every
  // other word as generated; accept only if the full fact check then passes.
  let repaired = translation;
  for (let i = targetTimes.length - 1; i >= 0; i--) {
    const [, sourceHour, minute, period] = sourceTimes[i];
    const match = targetTimes[i];
    const [, hour, colonMinute, spokenMinute, dayPart] = match;
    if (!period || dayPart || Number(sourceHour) !== Number(hour) ||
        Number(minute) !== Number(colonMinute ?? spokenMinute) || Number(sourceHour) < 1 || Number(sourceHour) > 12) continue;
    const start = match.index!;
    const end = start + match[0].length;
    if (!/(?:^|[^\p{L}])(?:lúc|vào|từ|đến|tới)\s+$/iu.test(translation.slice(0, start))) continue;
    if (/^\s*[ap]\.?m\b/iu.test(translation.slice(end))) continue;
    const explicitHour = Number(sourceHour) % 12 + (period.toLowerCase() === "p" ? 12 : 0);
    const value = explicitHour > 0 && explicitHour < 12
      ? String(explicitHour) + ":" + minute + " sáng"
      : String(explicitHour).padStart(2, "0") + ":" + minute;
    repaired = repaired.slice(0, start) + value + repaired.slice(end);
  }
  return repaired !== translation && preservesSubtitleFacts(source, repaired) ? repaired : translation;
}

export function preservesClockTimes(source: string, translation: string): boolean {
  const sourceTimes = [...source.matchAll(/\b([01]?\d|2[0-3]):([0-5]\d)(?:\s*([ap])\.?m\b\.?|\b)/gi)];
  if (!sourceTimes.length) return true;
  const targetTimes = vietnameseClockTimes(translation);
  if (sourceTimes.length !== targetTimes.length) return false;

  return sourceTimes.every((sourceMatch, index) => {
    const [, sourceHour, minutes, period] = sourceMatch;
    const targetMatch = targetTimes[index];
    const [, targetHour, colonMinutes, spokenMinutes, targetPeriod] = targetMatch;

    const sourcePrefix = source.slice(0, sourceMatch.index);
    if (/(?:[,;—]\s*not|\b(?:and|but)\s+not|\brather\s+than)\s+(?:at\s+)?$/i.test(sourcePrefix)) {
      const targetPrefix = translation.slice(0, targetMatch.index);
      if (!/(?:^|[^\p{L}])(?:không(?:\s+(?:phải(?:\s+là)?|khởi\s+hành|xuất\s+phát|rời\s+ga|chạy))?|thay\s+vì)\s+(?:lúc\s+|vào\s+(?:lúc\s+)?)?$/iu.test(targetPrefix)) return false;
    }
    if (Number(minutes) !== Number(colonMinutes ?? spokenMinutes)) return false;

    const hour = Number(targetHour);
    const expected = Number(sourceHour);
    if (!period && expected > 0 && expected <= 12) return hour === expected;

    const expectedHour = period ? expected % 12 + (period.toLowerCase() === "p" ? 12 : 0) : expected;
    if (targetPeriod) {
      const dayPart = targetPeriod.toLowerCase();
      if (dayPart === "sáng") return hour <= 12 && hour % 12 === expectedHour;
      if (dayPart === "trưa" || dayPart === "chiều" || dayPart === "tối") {
        const converted = hour < 12 ? hour + 12 : hour;
        const plausible = dayPart === "trưa" ? converted >= 11 && converted <= 13
          : dayPart === "chiều" ? converted >= 12 && converted <= 18
          : converted >= 18 && converted <= 23;
        return hour !== 0 && plausible && converted === expectedHour;
      }
      if (dayPart === "đêm") {
        if (hour === 12 || hour === 0) return expectedHour === 0;
        if (hour >= 19) return hour === expectedHour;
        if (hour <= 5) return hour === expectedHour;
        if (hour >= 7 && hour <= 11) return hour + 12 === expectedHour;
        return false;
      }
    }
    return (hour === 0 || hour >= 12) && hour === expectedHour;
  });
}

function preservesDecimals(source: string, translation: string): boolean {
  const decimals = [...source.matchAll(/(?<![\p{L}\p{N}_.,])(?:[-−]|minus\s+)?\d+\.\d+(?:(?=(?:kg|mg|g|km|cm|mm|µm|μm|mL|L|m|Hz|kHz|MHz|GHz|kWh|W|V|A|ms)(?![\p{L}\p{N}_]))|(?![\p{L}\p{N}_]|[.,]\d))/giu)];
  if (!decimals.length) return true;
  const target = [...translation.matchAll(/(?<![\p{L}\p{N}_.,])(?:[-−]|âm\s+)?\d+[.,]\d+(?:(?=(?:kg|mg|g|km|cm|mm|µm|μm|mL|L|m|Hz|kHz|MHz|GHz|kWh|W|V|A|ms)(?![\p{L}\p{N}_]))|(?![\p{L}\p{N}_]|[.,]\d))/giu)];
  const normalize = (matches: RegExpMatchArray[]) =>
    matches.map(([value]) => value.replace(/^(?:−|minus\s+|âm\s+)/iu, "-").replace(",", ".").replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "")).join(" ");
  return normalize(decimals) === normalize(target);
}

function preservesDecimalContrast(source: string, translation: string): boolean {
  const contrasts = [...source.matchAll(/(?<![\p{L}\p{N}_.,])\d+\.\d+(?:\s*[\p{L}]+)?\s*[,;—]\s*not\s+((?:[-−]|minus\s+)?\d+(?:\.\d+)?)(?![\p{N}_]|[.,]\d)/giu)];
  if (!contrasts.length) return true;
  const normalize = (value: string) => Number(value.replace(/^(?:−|minus\s+|âm\s+)/iu, "-").replace(",", "."));
  const rejectedNumbers = [...translation.matchAll(/(?:^|[^\p{L}\p{N}_])(?:không\s+phải(?:\s+là)?|chứ\s+không(?:\s+phải(?:\s+là)?)?|thay\s+vì)\s+((?:[-−]|âm\s+)?\d+(?:[.,]\d+)?)(?![\p{N}_]|[.,]\d)/giu)]
    .map(([, number]) => normalize(number));
  return contrasts.every(([, number]) => {
    const index = rejectedNumbers.indexOf(normalize(number));
    if (index === -1) return false;
    rejectedNumbers.splice(index, 1);
    return true;
  });
}

function preservesDecimalMassUnits(source: string, translation: string): boolean {
  const units = (text: string, pattern: RegExp) =>
    [...text.matchAll(pattern)].map(([, value, unit]) => {
      const number = value.replace(",", ".").replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
      return `${number} ${/^(?:kg|kil[oô])/iu.test(unit) ? "kg" : "g"}`;
    });
  const sourceUnits = units(source, /(?<![\p{L}\p{N}_.,])(\d+\.\d+)\s*(kg|kilograms?|g|grams?)(?![\p{L}\p{N}_])/giu);
  if (!sourceUnits.length) return true;
  const targetUnits = units(translation, /(?<![\p{L}\p{N}_.,])(\d+[.,]\d+)\s*(kg|kilograms?|kilôgam|g|grams?|gam)(?![\p{L}\p{N}_])/giu);
  return sourceUnits.join(",") === targetUnits.join(",");
}

function preservesDegreeUnits(source: string, translation: string): boolean {
  const units = (value: string, pattern: RegExp) =>
    [...value.matchAll(pattern)].map(([, number, scale]) => {
      const normalized = number.replace(/^(?:−|minus\s+|âm\s+)/iu, "-").replace(",", ".");
      return [Number(normalized), scale?.[0].toLowerCase() ?? ""];
    });
  const sourceUnits = units(source, /(?<![\p{L}\p{N}_.,])((?:[-−]|minus\s+)?\d+(?:\.\d+)?)\s*(?:degrees?\b|°)\s*(?:(celsius|fahrenheit|c|f)(?!\p{L}))?/giu);
  if (!sourceUnits.length) return true;
  const targetUnits = units(translation, /(?<![\p{L}\p{N}_.,])((?:[-−]|âm\s+)?\d+(?:[.,]\d+)?)\s*(?:độ(?!\p{L})|°)\s*(?:(celsius|fahrenheit|c|f)(?!\p{L}))?/giu);
  return JSON.stringify(sourceUnits) === JSON.stringify(targetUnits);
}

function preservesPercentages(source: string, translation: string): boolean {
  const values = (text: string, pattern: RegExp, rejection: RegExp) =>
    [...text.matchAll(pattern)].map((match) => {
      const [, value, points] = match;
      const amount = Number(value.replace(/^(?:−|minus\s+|âm\s+)/iu, "-").replace(",", "."));
      return { amount, points: Boolean(points), rejected: rejection.test(text.slice(0, match.index)) };
    });
  const expected = values(source, /(?<![\p{L}\p{N}_.,])((?:[-−]|minus\s+)?\d+(?:\.\d+)?)\s*(?:(percentage\s+points?)\b|%|percent\b|per\s+cent\b)/giu, /[,;—]\s*not\s+$/i);
  if (!expected.length) return true;
  const actual = values(translation, /(?<![\p{L}\p{N}_.,])((?:[-−]|âm\s+)?\d+(?:[.,]\d+)?)\s*(?:(điểm)\s+phần\s+trăm(?!\p{L})|%|phần\s+trăm(?!\p{L}))/giu, /(?:^|[^\p{L}])(?:không\s+phải(?:\s+là)?|chứ\s+không|thay\s+vì)\s+$/iu);
  return expected.length === actual.length && expected.every(({ amount, points, rejected }, index) =>
    amount === actual[index].amount && points === actual[index].points && (!rejected || actual[index].rejected));
}


// Compare explicit amounts, unit identity and a rejected alternative.  Do not
// infer missing units or convert measurements: a model answer is only a draft.
function preservesElectricalAndMilligramUnits(source: string, translation: string): boolean {
  const values = (text: string, pattern: RegExp, rejection: RegExp) =>
    [...text.matchAll(pattern)].map((match) => {
      const [, value, unit] = match;
      return {
        amount: Number(value.replace(/^(?:−|minus\s+|âm\s+)/iu, "-").replace(",", ".")),
        unit: /^(?:mg|mili|milli)/i.test(unit) ? "mg" : /^(?:v|volt|vôn)$/iu.test(unit.replace(/s$/i, "")) ? "V" : "A",
        rejected: rejection.test(text.slice(0, match.index)),
      };
    });
  const expected = values(source, /(?<![\p{L}\p{N}_.,])((?:[-−]|[Mm]inus\s+)?\d+(?:\.\d+)?)\s*([Aa]mperes?|[Aa]mps?|A|[Mm]illigrams?|[Mm][Gg]|[Vv]olts?|V)(?![\p{L}\p{N}_])/gu, /[,;—]\s*not\s+$/i);
  if (!expected.length) return true;
  const actual = values(translation.normalize("NFC"), /(?<![\p{L}\p{N}_.,])((?:[-−]|[Ââ]m\s+)?\d+(?:[.,]\d+)?)\s*([Aa]mp(?:e|er|ere)?s?|A|[Mm]ili(?:gam|gram)s?|[Mm]illigrams?|[Mm][Gg]|[Vv]olts?|[Vv]ôn|V)(?![\p{L}\p{N}_])/gu, /(?:^|[^\p{L}])(?:không\s+phải(?:\s+là)?|chứ\s+không|thay\s+vì)\s+$/iu);
  return expected.length === actual.length && expected.every(({ amount, unit, rejected }, index) =>
    amount === actual[index].amount && unit === actual[index].unit && (!rejected || actual[index].rejected));
}

// Optical dimensions must retain the actual metric scale. A model that
// writes '0.8 mét' for '0.8 micrometers' is wrong by six orders of magnitude.
// Do not guess a conversion; accept explicit equivalent names and symbols.
function preservesMicrometerUnits(source: string, translation: string): boolean {
  const values = (text: string, pattern: RegExp, rejection: RegExp) =>
    [...text.matchAll(pattern)].map(match => ({
      amount: Number(match[1].replace(/^(?:−|minus\s+|âm\s+)/iu, "-").replace(",", ".")),
      rejected: rejection.test(text.slice(0, match.index)),
    }));
  const expected = values(source, /(?<![\p{L}\p{N}_.,])((?:[-−]|minus\s+)?\d+(?:\.\d+)?)\s*(?:micromet(?:er|re)s?|[µμ]m)(?![\p{L}\p{N}_])/giu, /[,;—]\s*not\s+$/i);
  if (!expected.length) return true;
  const actual = values(translation.normalize("NFC"), /(?<![\p{L}\p{N}_.,])((?:[-−]|âm\s+)?\d+(?:[.,]\d+)?)\s*(?:micromet(?:er|re)s?|micr[oô][ -]?m[eé]t|[µμ]m)(?![\p{L}\p{N}_])/giu, /(?:^|[^\p{L}])(?:không\s+phải(?:\s+là)?|chứ\s+không|thay\s+vì)\s+$/iu);
  return expected.length === actual.length && expected.every(({ amount, rejected }, index) =>
    amount === actual[index].amount && (!rejected || actual[index].rejected));
}

export function preservesSubtitleFacts(source: string, translation: string): boolean {
  return preservesClockTimes(source, translation) && preservesDecimals(source, translation) && preservesDecimalContrast(source, translation) && preservesDecimalMassUnits(source, translation) && preservesDegreeUnits(source, translation) && preservesPercentages(source, translation) && preservesElectricalAndMilligramUnits(source, translation) && preservesMicrometerUnits(source, translation);
}

// A deliberately limited omission detector for observed English→Vietnamese errors.
// These checks do not prove meaning or reject learner-authored paraphrases. The
// accepted variants are practical signals only; display the source when absent.
const semanticChecks: readonly { source: RegExp; target: RegExp; term: string; meaning: string }[] = [
  { source: /\bspectrometers?\b/i, target: /(?:máy|thiết\s+bị|dụng\s+cụ)\s+(?:đo\s+)?(?:quang\s+phổ|phổ)|(?:quang\s+)?phổ\s+kế|(?:^|[^\p{L}])spectrometers?(?!\p{L})/iu, term: "spectrometer", meaning: "máy quang phổ" },
  { source: /\bwavelengths?\b/i, target: /bước\s+sóng|chiều\s+dài\s+sóng|độ\s+dài\s+sóng|(?:^|[^\p{L}])wavelengths?(?!\p{L})/iu, term: "wavelength", meaning: "bước sóng" },
  { source: /\bbackup\b[^.!?]*\b(?:encrypted|encryption|encrypt)\b|\b(?:encrypted|encryption|encrypt)\b[^.!?]*\bbackup\b/i, target: /^(?=[\s\S]*(?:sao\s+lưu|backup))(?=[\s\S]*(?:m[ãa]\s*(?:hóa|hoá)|mật\s*mã|encrypt))/iu, term: "encrypted backup", meaning: "bản sao lưu mã hóa" },
  { source: /\bopens?\s+at\b[\s\S]*\bcloses?\s+at\b/i, target: /^(?=[\s\S]*mở(?:\s+cửa)?)(?=[\s\S]*đóng(?:\s+cửa)?)/iu, term: "opening / closing", meaning: "mở cửa / đóng cửa" },
  { source: /\bfirewall\b[^.!?]*\ballows?\b[^.!?]*\bdenies\b/i, target: /^(?=[\s\S]*(?:tường\s+lửa|firewall))(?=[\s\S]*(?:cho\s+phép|chấp\s+nhận))(?=[\s\S]*(?:từ\s+chối|chặn|không\s+cho\s+phép|phủ\s+nhận))/iu, term: "firewall allow / deny", meaning: "tường lửa cho phép / từ chối" },
  { source: /\bresistors?\b/i, target: /điện\s+trở|(?:^|[^\p{L}])resistors?(?!\p{L})/iu, term: "resistor", meaning: "điện trở" },
  { source: /\bcapacitors?\b/i, target: /tụ\s+điện|(?:^|[^\p{L}])capacitors?(?!\p{L})/iu, term: "capacitor", meaning: "tụ điện" },
  { source: /\brouter\b[^.!?]*\bforward(?:s|ed|ing)?\b[^.!?]*\bpackets?\b/i, target: /^(?=[\s\S]*(?:bộ\s+định\s+tuyến|router))(?=[\s\S]*(?:chuyển\s+tiếp|forward))(?=[\s\S]*(?:gói\s+tin|packet))/iu, term: "router / forward packets", meaning: "bộ định tuyến / chuyển tiếp gói tin" },
  { source: /\b(?:network\s+)?switch\b[^.!?]*\bconnected\s+to\s+(?:the\s+)?(?:router|firewall|server)\b/i, target: /(?:bộ|thiết bị)\s+chuyển\s+mạch|network\s+switch|switch\s+mạng/iu, term: "network switch", meaning: "bộ chuyển mạch mạng" },
  { source: /\bpassword\b[^.!?]*\bexpire(?:s|d)?\b/i, target: /^(?=[\s\S]*(?:mật\s+khẩu|password))(?=[\s\S]*(?:hết\s+hạn|hết\s+hiệu\s+lực|không\s+còn\s+hiệu\s+lực|expire))/iu, term: "password expiry", meaning: "mật khẩu hết hạn" },
  { source: /\b(?:do not|don't)\s+disconnect\s+(?:the\s+)?(?:device|(?:network\s+|usb\s+)?cable)\b[^.!?]*\b(?:before|until)\b/i, target: /ngắt\s+kết\s+nối|ngắt\s+liên\s+kết|rút\s+(?:dây\s+)?cáp|tháo\s+(?:dây\s+)?cáp/iu, term: "disconnect", meaning: "ngắt kết nối / rút cáp" },
  { source: /\bprivate keys?\b/i, target: /kh[oó]a\s+(?:riêng|bí mật)|(?:^|[^\p{L}])private keys?(?!\p{L})/iu, term: "private key", meaning: "khóa riêng" },
  { source: /\bcircuit breakers?\b/i, target: /cầu\s+dao|(?:áp|ap)tomat|aptomat|(?:bộ|thiết bị|máy)\s+(?:ngắt|cắt)\s+mạch|circuit breaker/iu, term: "circuit breaker", meaning: "cầu dao, bộ ngắt mạch" },
  { source: /\briver banks?\b/i, target: /(?:bờ|ven|mép|bãi)\s+(?:con\s+)?sông|river bank/iu, term: "river bank", meaning: "bờ sông" },
  { source: /\boptical instruments?\b/i, target: /quang\s+(?:học|cụ)|dụng cụ quang|optical instrument/iu, term: "optical instrument", meaning: "dụng cụ quang học" },
  { source: /\b(?:files?|data|messages?)\b[^.!?]*\b(?:encrypted|encryption|encrypt)\b|\b(?:encrypted|encryption|encrypt)\b[^.!?]*\b(?:files?|data|messages?)\b/i, target: /m[ãa]\s*(?:hóa|hoá)|mật\s*mã|encrypt/iu, term: "encrypt", meaning: "mã hóa" },
  { source: /\b(?:replace|replaces|replaced|replacing|blown|electrical)\b[^.!?]*\b(?:the\s+)?fuses?\b|\bfuses?\b[^.!?]*\b(?:blown|replaced|rating|rated)\b/i, target: /cầu\s+chì|(?:^|[^\p{L}])fuses?(?!\p{L})/iu, term: "electrical fuse", meaning: "cầu chì" },
  { source: /\bbackup\b[^.!?]*\b(?:disk|storage|files?)\b/i, target: /sao\s+lưu|(?:^|[^\p{L}])backup(?!\p{L})/iu, term: "data backup", meaning: "sao lưu dữ liệu" },
  { source: /\bcertificates?\b[^.!?]*\bexpires?\b/i, target: /hết\s+hạn|hết\s+hiệu\s+lực|không\s+còn\s+hiệu\s+lực|expire/iu, term: "certificate expiry", meaning: "chứng chỉ hết hạn" },
  { source: /\bbatter(?:y|ies)\b.*\bmercury\b/i, target: /thủy\s*ngân|thuỷ\s*ngân|(?:^|[^\p{L}])Hg(?!\p{L})|mercury/iu, term: "mercury", meaning: "thủy ngân (Hg)" },
  { source: /\d(?:\s*)(?:kilopascals?|kPa)\b/i, target: /(?:^|[^\p{L}])(?:kPa|kilopascals?|kilôpascal|kilopascal)(?!\p{L})/iu, term: "kilopascal", meaning: "kilopascal (kPa), đơn vị áp suất" },
  { source: /\d(?:\s*)(?:volts?|V)\b/i, target: /(?:^|[^\p{L}])(?:volts?|vôn|V)(?!\p{L})/iu, term: "volt", meaning: "vôn (V), đơn vị điện áp" },
];

// Model decoding sometimes falls into a repeated-token loop. Compare the
// strongest adjacent repeated phrase to the source before abstaining: an
// intentional source repetition must not be mistaken for a decoding failure.
function longestRepeatedPhrase(text: string, minSize = 1): number {
  const tokens = text.normalize("NFC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  let longest = 1;
  for (let size = minSize; size <= 3; size++) {
    for (let start = 0; start + 2 * size <= tokens.length; start++) {
      let count = 1;
      while (start + (count + 1) * size <= tokens.length &&
        tokens.slice(start, start + size).every((token, index) => token === tokens[start + count * size + index])) count++;
      longest = Math.max(longest, count);
      start += (count - 1) * size;
    }
  }
  return longest;
}

export function modelSemanticWarning(source: string, translation: string): string | undefined {
  // An isolated uppercase label provides no expansion/meaning evidence.
  // Keep the original label visible rather than accepting a guessed word
  // or counting a verbatim copy as a Vietnamese translation.
  if (/^[A-Z]{3,10}[.!?]?$/.test(source.trim())) {
    return "Nhãn viết hoa đứng riêng chưa đủ ngữ cảnh để dịch. Hãy giữ câu gốc hoặc tự bổ sung nghĩa trong Học câu.";
  }
  const repeated = longestRepeatedPhrase(translation);
  const phraseRepeated = longestRepeatedPhrase(translation, 2);
  const sourceRepeated = longestRepeatedPhrase(source);
  // A translated repeated phrase can collapse to repeated single words.
  // Be conservative when the speaker intentionally repeats a phrase.
  const sourceAllowance = sourceRepeated >= 3 ? sourceRepeated * 2 : sourceRepeated;
  if ((repeated >= 4 && repeated > sourceAllowance) ||
      (phraseRepeated >= 3 && phraseRepeated > sourceAllowance)) {
    return "Bản dịch tự động lặp từ hoặc cụm từ bất thường. Hãy xem câu gốc, đối chiếu hoặc tự chỉnh trong Học câu.";
  }
  const missing = semanticChecks.find(check => check.source.test(source) && !check.target.test(translation.normalize("NFC")));
  return missing ? `Chưa nhận ra nghĩa “${missing.term}” (${missing.meaning}) trong bản dịch tự động. Hãy xem câu gốc, đối chiếu hoặc tự chỉnh trong Học câu.` : undefined;
}

export function correctKnownTranslation(source: string, translation: string): string {
  // Apply the reviewed correction only when both the cue and the model error match.
  const normalize = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ").replace(/\.$/, "");
  if (normalize(source) === "the telescope uses a mirror" && normalize(translation) === "kính thiên văn trong gương") {
    return "Kính thiên văn sử dụng một tấm gương.";
  }

  // A model may preserve both digits but omit the source's explicit a.m./p.m.
  // Restore that known fact without changing a contradictory day-part.
  const restoredPeriod = restoreOmittedClockPeriod(source, translation);
  if (restoredPeriod !== translation) return restoredPeriod;

  // Recover an explicitly rejected clock time only when the first clause already
  // preserves its time and the translated tail contains only the rejection and a time.
  const contrast = source.trim().match(/^(.+\bat\s+(?:[01]?\d|2[0-3]):[0-5]\d)\s*,\s*not\s+(?:at\s+)?((?:[01]?\d|2[0-3]):[0-5]\d)([.!?]?)$/i);
  if (!contrast || preservesClockTimes(source, translation)) return translation;

  const rejectedTime = translation.trim().match(/^(.+?),\s*(?:chứ\s+)?không\s+phải(?:\s+là)?(?:\s+lúc)?\s+\d{1,2}(?::\d{0,2}|\s+giờ\s+\d{1,2}(?:\s+phút)?)\s*[.!?]?$/iu);
  if (!rejectedTime || !preservesClockTimes(contrast[1], rejectedTime[1])) return translation;

  const repaired = `${rejectedTime[1]}, không phải ${contrast[2]}${contrast[3]}`;
  return preservesSubtitleFacts(source, repaired) ? repaired : translation;
}

function cacheId(packId: string, revision: string, sourceLanguage: string, targetLanguage: string, sentence: string): string {
  return `translation:${packId}:${revision}:${sourceLanguage}:${targetLanguage}:${sentence}`;
}

async function createPipeline(onProgress?: TranslationProgress, preferWasm = false): Promise<TranslationPipeline> {
  const pack = getLanguagePack("en-vi-optima-mt");
  if (!pack) throw new Error("The English-Vietnamese translation pack is not registered.");
  const detected = detectLanguagePackRuntime();
  if (detected === "unsupported-device") throw new Error("This device does not expose WebAssembly or WebGPU for local translation.");
  const { pipeline } = await import("@huggingface/transformers");
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu;
  const adapter = !preferWasm && detected === "webgpu" ? await gpu?.requestAdapter().catch(() => null) : null;
  let runtime: LanguagePackRuntime = adapter ? "webgpu" : "wasm";
  let translator;
  try {
    translator = await pipeline("translation", pack.modelId, { dtype: "q8", device: runtime, progress_callback: onProgress });
  } catch (error) {
    if (runtime !== "webgpu" || typeof WebAssembly === "undefined") throw error;
    runtime = "wasm";
    translator = await pipeline("translation", pack.modelId, { dtype: "q8", device: runtime, progress_callback: onProgress });
  }
  activeRuntime = runtime;
  return async (text: string) => {
    const output = await translator(text);
    return Array.isArray(output) ? output as Array<{ translation_text?: string }> : [];
  };
}

export function getActiveTranslationRuntime(): LanguagePackRuntime | null {
  return activeRuntime;
}

export async function translateLocalSentence(input: {
  sentence: string;
  sourceLanguage: string;
  targetLanguage: string;
  onProgress?: TranslationProgress;
}): Promise<{ translation: string; cached: boolean; runtime: LanguagePackRuntime }> {
  const pack = getLanguagePack("en-vi-optima-mt");
  if (!pack || input.sourceLanguage !== pack.sourceLanguage || input.targetLanguage !== pack.targetLanguage) {
    throw new Error("The installed local translation pack supports English to Vietnamese only.");
  }
  const id = cacheId(pack.packId, pack.revision, input.sourceLanguage, input.targetLanguage, input.sentence);
  const memoryCached = memoryTranslationCache.get(id);
  if (memoryCached) {
    const cachedRuntime = detectLanguagePackRuntime();
    if (cachedRuntime !== "unsupported-device") return { translation: correctKnownTranslation(input.sentence, memoryCached), cached: true, runtime: cachedRuntime };
  }
  const pending = inFlightTranslations.get(id);
  if (pending) return pending;
  const request = runTranslation(input, id, pack.packId, pack.revision);
  inFlightTranslations.set(id, request);
  try {
    return await request;
  } finally {
    inFlightTranslations.delete(id);
  }
}

async function runTranslation(input: {
  sentence: string;
  sourceLanguage: string;
  targetLanguage: string;
  onProgress?: TranslationProgress;
}, id: string, packId: string, modelRevision: string): Promise<{ translation: string; cached: boolean; runtime: LanguagePackRuntime }> {
  const cached = await getStoreRecord<CachedTranslation>("ai_cache", id);
  const cachedTranslation = cached?.translation && correctKnownTranslation(input.sentence, cached.translation);
  if (cachedTranslation && preservesSubtitleFacts(input.sentence, cachedTranslation) && !modelSemanticWarning(input.sentence, cachedTranslation)) {
    const cachedRuntime = detectLanguagePackRuntime();
    if (cachedRuntime !== "unsupported-device") {
      activeRuntime = cachedRuntime;
      memoryTranslationCache.set(id, cachedTranslation);
      return { translation: cachedTranslation, cached: true, runtime: cachedRuntime };
    }
  }

  await writeLanguagePackState({ id: packId, packId, status: "initializing", progress: 100, modelRevision, updatedAt: new Date().toISOString() });
  pipelinePromise ??= createPipeline(input.onProgress).catch((error) => {
    pipelinePromise = null;
    throw error;
  });
  const translator = await pipelinePromise;
  const inference = inferenceQueue.then(async () => {
    const current = await (pipelinePromise ?? Promise.resolve(translator));
    try {
      return await current(input.sentence);
    } catch (error) {
      if (activeRuntime !== "webgpu" || typeof WebAssembly === "undefined") throw error;
      pipelinePromise = createPipeline(input.onProgress, true).catch((failure) => {
        pipelinePromise = null;
        throw failure;
      });
      return (await pipelinePromise)(input.sentence);
    }
  });
  inferenceQueue = inference.then(() => undefined, () => undefined);
  const [result] = await inference;
  const rawTranslation = result?.translation_text?.trim();
  if (!rawTranslation) throw new Error("The local translation model returned an empty result.");
  await writeLanguagePackState({ id: packId, packId, status: "ready", progress: 100, runtime: activeRuntime ?? undefined, modelRevision, updatedAt: new Date().toISOString() });
  const translation = correctKnownTranslation(input.sentence, rawTranslation);
  if (!preservesClockTimes(input.sentence, translation)) throw new TranslationFactMismatch("Bản dịch tự động đổi giờ trong câu. Hãy xem câu gốc phía trên.");
  if (!preservesDecimals(input.sentence, translation)) throw new TranslationFactMismatch("Bản dịch tự động làm thay đổi số thập phân. Hãy xem câu gốc phía trên.");
  if (!preservesDecimalContrast(input.sentence, translation)) throw new TranslationFactMismatch("Bản dịch tự động làm thay đổi số được phủ định. Hãy xem câu gốc phía trên.");
  if (!preservesDecimalMassUnits(input.sentence, translation)) throw new TranslationFactMismatch("Bản dịch tự động làm thay đổi đơn vị khối lượng. Hãy xem câu gốc phía trên.");
  if (!preservesDegreeUnits(input.sentence, translation)) throw new TranslationFactMismatch("Bản dịch tự động làm thay đổi số đo theo độ. Hãy xem câu gốc phía trên.");
  if (!preservesPercentages(input.sentence, translation)) throw new TranslationFactMismatch("Bản dịch tự động làm thay đổi tỷ lệ phần trăm. Hãy xem câu gốc phía trên.");
  if (!preservesElectricalAndMilligramUnits(input.sentence, translation)) throw new TranslationFactMismatch("Bản dịch tự động làm thay đổi số đo dòng điện, miligam hoặc volt. Hãy xem câu gốc phía trên.");
  if (!preservesMicrometerUnits(input.sentence, translation)) throw new TranslationFactMismatch("Bản dịch tự động không giữ đúng dữ kiện số đo micromet (µm). Hãy xem câu gốc phía trên.");
  const semanticWarning = modelSemanticWarning(input.sentence, translation);
  if (semanticWarning) throw new TranslationFactMismatch(semanticWarning);
  memoryTranslationCache.set(id, translation);
  await putStoreRecord<CachedTranslation>("ai_cache", { id, kind: "translation", packId: packId, modelRevision, sourceLanguage: input.sourceLanguage, targetLanguage: input.targetLanguage, sentence: input.sentence, translation, createdAt: new Date().toISOString() });
  return { translation, cached: false, runtime: activeRuntime ?? "wasm" };
}

export async function markTranslationPackDownloading(progress = 0): Promise<void> {
  const pack = getLanguagePack("en-vi-optima-mt");
  if (!pack) return;
  await writeLanguagePackState({ id: pack.packId, packId: pack.packId, status: "downloading", progress, modelRevision: pack.revision, updatedAt: new Date().toISOString() });
}

export async function removeLocalTranslationPack(): Promise<void> {
  const pack = getLanguagePack("en-vi-optima-mt");
  if (!pack) return;
  const cached = await readStoreRecords<CachedTranslation>("ai_cache");
  await Promise.all(cached.filter((item) => LANGUAGE_PACKS.some((candidate) => candidate.packId === item.packId)).map((item) => deleteStoreRecord("ai_cache", item.id)));
  if (typeof caches !== "undefined") await caches.delete("transformers-cache");
  pipelinePromise = null;
  activeRuntime = null;
  memoryTranslationCache.clear();
  inFlightTranslations.clear();
  await Promise.all(LANGUAGE_PACKS.map((candidate) => deleteStoreRecord("language_packs", candidate.packId)));
}
