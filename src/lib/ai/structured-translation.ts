import { translateBoundedTechnicalSentence } from "./bounded-technical-sentence.ts";

// Original, deliberately closed English → Vietnamese compositional grammar.
// A match consumes the entire sentence and accepts only known subject/verb/object
// combinations. Never paraphrase an unfamiliar modifier, question or fragment.
export type StructuredTranslation = { translation: string; pattern: "technical-action" | "schedule" | "mass" };
type Action = { positive: string; base: string; past?: string; meaning: string; objects: Record<string,string> };
const actions: Record<string, { subject: string; verbs: Action[] }> = {
  "firewall": { subject: "Tường lửa", verbs: [
    { positive: "blocks", base: "block", meaning: "chặn", objects: { "unauthorized network traffic": "lưu lượng mạng trái phép", "incoming connections": "các kết nối đến", "malicious packets": "các gói tin độc hại" } },
    { positive: "rejects", base: "reject", meaning: "từ chối", objects: { "packets from unknown sources": "các gói tin từ nguồn không xác định", "incoming connections": "các kết nối đến" } },
  ] },
  "router": { subject: "Bộ định tuyến", verbs: [
    { positive: "forwards", base: "forward", past: "forwarded", meaning: "chuyển tiếp", objects: { "the packet": "gói tin", "a packet": "một gói tin", "the packets": "các gói tin", "packets": "các gói tin", "multicast packets": "các gói tin đa hướng", "packets between networks": "các gói tin giữa các mạng", "packets to the next hop": "các gói tin đến nút kế tiếp" } },
  ] },
  "server": { subject: "Máy chủ", verbs: [
    { positive: "accepts", base: "accept", meaning: "chấp nhận", objects: { "connections from outside the network": "các kết nối từ bên ngoài mạng", "incoming connections": "các kết nối đến" } },
    { positive: "stores", base: "store", meaning: "lưu trữ", objects: { "passwords": "mật khẩu", "encrypted passwords": "mật khẩu đã mã hóa" } },
  ] },
  "sensor": { subject: "Cảm biến", verbs: [
    { positive: "detects", base: "detect", meaning: "phát hiện", objects: { "smoke": "khói", "motion": "chuyển động", "heat": "nhiệt" } },
  ] },
  "smoke detector": { subject: "Máy dò khói", verbs: [
    { positive: "detects", base: "detect", meaning: "phát hiện", objects: { "smoke": "khói" } },
  ] },
  "telescope": { subject: "Kính thiên văn", verbs: [
    { positive: "uses", base: "use", meaning: "sử dụng", objects: { "a mirror": "một tấm gương", "a lens": "một thấu kính" } },
  ] },
  "camera": { subject: "Máy ảnh", verbs: [
    { positive: "uses", base: "use", meaning: "sử dụng", objects: { "a lens": "một thấu kính", "a sensor": "một cảm biến" } },
  ] },
};
const schedule: Record<string,string> = {
  "pump operates": "Máy bơm hoạt động", "train leaves": "Tàu khởi hành", "bus leaves": "Xe buýt khởi hành",
  "meeting starts": "Cuộc họp bắt đầu",
};
const unit: Record<string,string> = { gram: "gam", grams: "gam", kilogram: "kg", kilograms: "kg", g: "gam", kg: "kg" };
const material: Record<string,string> = { salt: "muối", sugar: "đường", sand: "cát" };
const amount = "(?:0|[1-9]\\d{0,5})(?:\\.\\d{1,3})?";
const clock = "(?:[01]?\\d|2[0-3]):[0-5]\\d";
const weightPattern = new RegExp(`^the (package|parcel) weighs (${amount}) (gram|grams|kilogram|kilograms|g|kg), not (${amount})$`);
const samplePattern = new RegExp(`^the sample contains (${amount}) (gram|grams|kilogram|kilograms|g|kg) of (salt|sugar|sand)$`);
const schedulePattern = new RegExp(`^the (pump operates|train leaves|bus leaves|meeting starts) at (${clock}), not (?:at )?(${clock})$`);
const viNumber = (value: string) => value.replace(".", ",");


// Closed technical relations, quantities and safety instructions. Context is
// required by the entire construction: "switch" alone may mean a physical switch.
// Only explicit time/count units and known clause/event pairs are accepted.
const connectionPattern = /^the (network switch|switch) (is|was)( not)? connected to the (router|firewall|server)$/;
const expiryPattern = /^the (password|temporary password) (expires|does not expire|doesn't expire) after ([1-9]\d{0,3}) (days?|hours?|weeks?|months?)$/;
const disconnectPattern = /^do not disconnect the (device|cable|network cable|usb cable) (before|until) the (update|installation|file transfer) (finishes|is complete)$/;
const networkNouns: Record<string, string> = { router: "bộ định tuyến", firewall: "tường lửa", server: "máy chủ" };
const timeUnits: Record<string, string> = { day: "ngày", hour: "giờ", week: "tuần", month: "tháng" };
const devices: Record<string, string> = { device: "thiết bị", cable: "cáp", "network cable": "cáp mạng", "usb cable": "cáp USB" };
const events: Record<string, string> = { update: "bản cập nhật", installation: "quá trình cài đặt", "file transfer": "quá trình truyền tệp" };

function translateTechnicalRelation(text: string): StructuredTranslation | undefined {
  const connection = text.match(connectionPattern);
  if (connection) return { translation: "Bộ chuyển mạch " + (connection[2] === "was" ? "đã " : "") + (connection[3] ? "không " : "") + "được kết nối với " + networkNouns[connection[4]] + ".", pattern: "technical-action" };
  const expiry = text.match(expiryPattern);
  if (expiry) {
    const [, subject, verb, count, rawUnit] = expiry;
    const duration = timeUnits[rawUnit.replace(/s$/, "")];
    return { translation: (subject === "password" ? "Mật khẩu" : "Mật khẩu tạm thời") + (verb === "expires" ? "" : " không") + " hết hạn sau " + count + " " + duration + ".", pattern: "technical-action" };
  }
  const instruction = text.match(disconnectPattern);
  if (instruction) return { translation: "Đừng ngắt kết nối " + devices[instruction[1]] + (instruction[2] === "before" ? " trước khi " : " cho đến khi ") + events[instruction[3]] + " hoàn tất.", pattern: "technical-action" };
}

export function translateStructuredSentence(source: string, sourceLanguage: string, targetLanguage: string): StructuredTranslation | undefined {
  if (sourceLanguage !== "English" || targetLanguage !== "Vietnamese" || source.length > 200) return;
  // Require a complete declarative sentence, including punctuation. Normalize
  // only whitespace, case and the curly apostrophe in a recognized contraction.
  const clean = source.trim().replace(/\s+/g, " ").replace(/’/g, "'").toLowerCase();
  if (!clean.endsWith(".")) return;
  const text = clean.slice(0, -1);
  for (const [noun, entry] of Object.entries(actions)) {
    const prefix = `the ${noun} `;
    if (!text.startsWith(prefix)) continue;
    const rest = text.slice(prefix.length);
    for (const action of entry.verbs) {
      const forms = [
        { verb: action.positive, aspect: "" },
        { verb: `does not ${action.base}`, aspect: "không " },
        { verb: `doesn't ${action.base}`, aspect: "không " },
        ...(action.past ? [
          { verb: action.past, aspect: "đã " },
          { verb: `did not ${action.base}`, aspect: "đã không " },
          { verb: `didn't ${action.base}`, aspect: "đã không " },
        ] : []),
      ];
      for (const { verb, aspect } of forms) {
        if (!rest.startsWith(verb + " ")) continue;
        const object = rest.slice(verb.length + 1);
        const meaning = Object.hasOwn(action.objects, object) ? action.objects[object] : undefined;
        if (meaning) return { translation: `${entry.subject} ${aspect}${action.meaning} ${meaning}.`, pattern: "technical-action" };
      }
    }
  }
  const composed = translateBoundedTechnicalSentence(text);
  if (composed) return { translation: composed, pattern: "technical-action" };
  const relation = translateTechnicalRelation(text);
  if (relation) return relation;
  const time = text.match(schedulePattern);
  if (time && time[2] !== time[3]) return { translation: `${schedule[time[1]]} lúc ${time[2]}, không phải ${time[3]}.`, pattern: "schedule" };
  const mass = text.match(weightPattern);
  if (mass && Number(mass[2]) !== Number(mass[4])) return { translation: `Kiện hàng nặng ${viNumber(mass[2])} ${unit[mass[3]]}, không phải ${viNumber(mass[4])} ${unit[mass[3]]}.`, pattern: "mass" };
  const sample = text.match(samplePattern);
  if (sample) return { translation: `Mẫu chứa ${viNumber(sample[1])} ${unit[sample[2]]} ${material[sample[3]]}.`, pattern: "mass" };
}
