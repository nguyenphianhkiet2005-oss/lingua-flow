// Deliberately closed compositions. Each slot has an independent meaning;
// no matching of whole examples or repairing guessed model text. Any unknown
// modifier, relation, unit, clause, or incompatible verb abstains.
type Verb = { base: string; present: string; past: string; vi: string };
const forms = (verb: Verb) => [
  [verb.present, verb.vi],
  [verb.past, "đã " + verb.vi],
  ["does not " + verb.base, "không " + verb.vi],
  ["doesn't " + verb.base, "không " + verb.vi],
  ["did not " + verb.base, "đã không " + verb.vi],
  ["didn't " + verb.base, "đã không " + verb.vi],
  ["must " + verb.base, "phải " + verb.vi],
  ["must not " + verb.base, "không được " + verb.vi],
  ["should " + verb.base, "nên " + verb.vi],
  ["should not " + verb.base, "không nên " + verb.vi],
] as const;
const sound = { base: "sound", present: "sounds", past: "sounded", vi: "kêu" };
const cache = { base: "cache", present: "caches", past: "cached", vi: "lưu" };
const trap = { base: "trap", present: "traps", past: "trapped", vi: "giữ lại" };
const retain = { base: "retain", present: "retains", past: "retained", vi: "giữ lại" };
const detect = { base: "detect", present: "detects", past: "detected", vi: "phát hiện" };

const alarmSubjects = { alarm: "Còi báo động", "warning buzzer": "Còi cảnh báo" };
const alarmConditions = {
  "the chamber is empty": "buồng đang trống", "the chamber was empty": "buồng đang trống",
  "the door is open": "cửa đang mở", "the door was open": "cửa đang mở",
  "the pump is running": "máy bơm đang chạy", "the pump was running": "máy bơm đang chạy",
};
const dnsObjects = { response: "phản hồi", answer: "câu trả lời", record: "bản ghi" };
const expiryConditions = {
  "the record expires": "bản ghi hết hạn", "the record expired": "bản ghi hết hạn",
  "the entry expires": "mục nhập hết hạn", "the entry expired": "mục nhập hết hạn",
};
const temporal = { while: "khi", when: "khi", before: "trước khi", until: "cho đến khi" };
function lookup<T extends Record<string, string>>(map: T, key: string): string | undefined {
  return Object.hasOwn(map, key) ? map[key] : undefined;
}
const dimensionSubjects = [
  { en: "filter", vi: "Bộ lọc", verbs: [trap, retain] },
  { en: "sensor", vi: "Cảm biến", verbs: [detect] },
];
const sizePattern = /^(larger|smaller) than ((?:0|[1-9]\d{0,5})(?:\.\d{1,3})?) (micrometers?|micrometres?|μm|µm)( in the liquid)?$/;

// a.m./p.m. must be explicit for every time in this construction. The
// earlier 24-hour schedule rule remains independent; never infer a period.
const explicitClock = "(1[0-2]|[1-9]):([0-5]\\d) ?([ap])\\.?m\\.?";
const timeClause = new RegExp(`^at ${explicitClock}(?:, not (?:at )?${explicitClock})?$`);
const timeSubjects = [
  { en: "technician", vi: "Kỹ thuật viên", verb: {base:"arrive",present:"arrives",past:"arrived",vi:"đến"} },
  { en: "pump", vi: "Máy bơm", verb: {base:"start",present:"starts",past:"started",vi:"khởi động"} },
  { en: "pump", vi: "Máy bơm", verb: {base:"stop",present:"stops",past:"stopped",vi:"dừng"} },
  { en: "train", vi: "Tàu", verb: {base:"leave",present:"leaves",past:"left",vi:"khởi hành"} },
  { en: "bus", vi: "Xe buýt", verb: {base:"leave",present:"leaves",past:"left",vi:"khởi hành"} },
];
function clock(hour: string, minute: string, period: string) {
  const h = Number(hour) % 12 + (period === "p" ? 12 : 0);
  // Preserve an explicit morning marker when time is 1–11 a.m.;
  // midnight/noon and afternoon use unambiguous 24-hour notation.
  return { minuteOfDay: h * 60 + Number(minute), vi: h > 0 && h < 12 ? `${h}:${minute} sáng` : `${String(h).padStart(2,"0")}:${minute}` };
}

export function translateBoundedTechnicalSentence(text: string): string | undefined {
  for (const [subject, vi] of Object.entries(alarmSubjects)) {
    for (const [verb, action] of forms(sound)) {
      const prefix = `the ${subject} ${verb} `;
      if (!text.startsWith(prefix)) continue;
      for (const [link, connector] of Object.entries(temporal)) {
        if (!text.slice(prefix.length).startsWith(link + " ")) continue;
        const condition = lookup(alarmConditions, text.slice(prefix.length + link.length + 1));
        if (condition) return `${vi} ${action} ${connector} ${condition}.`;
      }
    }
  }
  for (const [verb, action] of forms(cache)) {
    const prefix = `the dns resolver ${verb} the `;
    if (!text.startsWith(prefix)) continue;
    const rest = text.slice(prefix.length);
    const parts = rest.split(" until ");
    if (parts.length !== 2) continue;
    const object = lookup(dnsObjects, parts[0]), condition = lookup(expiryConditions, parts[1]);
    if (object && condition) return `Trình phân giải DNS ${action} ${object} vào bộ nhớ đệm cho đến khi ${condition}.`;
  }
  for (const { en, vi, verbs } of dimensionSubjects) {
    for (const verb of verbs) for (const [form, action] of forms(verb)) {
      const prefix = `the ${en} ${form} particles `;
      if (!text.startsWith(prefix)) continue;
      const size = text.slice(prefix.length).match(sizePattern);
      if (!size || Number(size[2]) <= 0) continue;
      return `${vi} ${action} các hạt ${size[1] === "larger" ? "lớn" : "nhỏ"} hơn ${size[2].replace(".", ",")} micromet${size[4] ? " trong chất lỏng" : ""}.`;
    }
  }
  for (const { en, vi, verb } of timeSubjects) {
    // Positive present/past only: negative or modal time contrast is a
    // different scope and must be handled by the model or learner.
    for (const [form, action] of forms(verb).slice(0,2)) {
      const prefix = `the ${en} ${form} `;
      if (!text.startsWith(prefix)) continue;
      const time = text.slice(prefix.length).match(timeClause);
      if (!time) continue;
      const first = clock(time[1],time[2],time[3]);
      const second = time[4] ? clock(time[4],time[5],time[6]) : undefined;
      if (second && first.minuteOfDay === second.minuteOfDay) continue;
      return `${vi} ${action} lúc ${first.vi}${second ? ", không phải " + second.vi : ""}.`;
    }
  }
}
