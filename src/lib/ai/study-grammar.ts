/** Small original teaching rules, not a statistical parser or translation model. */
type Copy = { explanation: string; example: string; translation: string; question: string; choices: [string, string, string] };
type Rule = { structure: string; pattern: RegExp; en: Copy; vi: Copy };

const rules: Rule[] = [
  {
    structure: "modal perfect: should have + past participle",
    pattern: /\bshould\s+have\s+(?:been|gone|written|made|known|done|seen|taken|\w+ed)\b/i,
    en: { explanation: "Should have + past participle evaluates a past action, often a missed obligation or regret.", example: "You should have called earlier.", translation: "You should have called earlier.", question: "What does should have + past participle usually refer to?", choices: ["An evaluation of a past action", "A future appointment", "A comparison of two nouns"] },
    vi: { explanation: "Should have + quá khứ phân từ dùng để nhận xét về một việc trong quá khứ, thường là việc lẽ ra nên làm hoặc điều tiếc nuối.", example: "You should have called earlier.", translation: "Bạn lẽ ra nên gọi sớm hơn.", question: "Should have + quá khứ phân từ thường diễn đạt điều gì?", choices: ["Nhận xét về một việc trong quá khứ", "Một cuộc hẹn tương lai", "So sánh hai danh từ"] },
  },
  {
    structure: "third conditional: if + past perfect, would have + past participle",
    pattern: /\bif\b[^.!?;]*?\bhad\s+(?:been|gone|written|known|done|seen|taken|\w+ed)\b[^.!?;]*?\bwould\s+have\s+(?:been|gone|written|known|done|seen|taken|\w+ed)\b/i,
    en: { explanation: "This pattern imagines a different past condition and a different past result.", example: "If I had known, I would have acted sooner.", translation: "If I had known, I would have acted sooner.", question: "What time does this conditional normally describe?", choices: ["An unreal alternative in the past", "A regular habit", "An instruction for the present"] },
    vi: { explanation: "Câu điều kiện loại 3 giả định một điều kiện khác trong quá khứ và kết quả đã có thể xảy ra nếu điều kiện đó đúng.", example: "If I had known, I would have acted sooner.", translation: "Nếu tôi đã biết, tôi đã hành động sớm hơn.", question: "Câu điều kiện loại 3 thường diễn đạt điều gì?", choices: ["Một giả định trái với quá khứ", "Một thói quen", "Một yêu cầu ở hiện tại"] },
  },
  {
    structure: "present perfect progressive",
    pattern: /\b(?:has|have)\s+been\s+\w+ing\b/i,
    en: { explanation: "Have/has been + -ing emphasizes a continuing or recently ongoing activity.", example: "She has been studying all morning.", translation: "She has been studying all morning.", question: "Which idea does have/has been + -ing emphasize?", choices: ["The duration or ongoing nature of an activity", "A command", "A noun's possession"] },
    vi: { explanation: "Have/has been + V-ing (hiện tại hoàn thành tiếp diễn) nhấn mạnh quá trình hoặc thời gian của hoạt động bắt đầu trong quá khứ và tiếp tục đến gần hiện tại.", example: "She has been studying all morning.", translation: "Cô ấy đã học suốt cả buổi sáng.", question: "Have/has been + V-ing nhấn mạnh điều gì?", choices: ["Quá trình hoặc thời gian của hoạt động", "Mệnh lệnh", "Sở hữu của danh từ"] },
  },
  {
    structure: "passive voice candidate",
    // Be + participle can also be adjectival; an explicit by-phrase makes this a stronger cue, but not proof.
    pattern: /\b(?:am|is|are|was|were|be|been)\s+(?:being\s+)?(?:written|made|built|known|sent|taken|given|\w+ed)\s+by\b/i,
    en: { explanation: "Be + past participle with a by-phrase can indicate passive voice. In a passive reading, the subject receives the action. This is a surface clue, not a full parse.", example: "The report was reviewed by a colleague.", translation: "The report was reviewed by a colleague.", question: "In a passive reading of this construction, what does the subject do?", choices: ["Receives the action", "Always performs the action", "Marks a question word"] },
    vi: { explanation: "Be + quá khứ phân từ kèm cụm by có thể là câu bị động. Theo cách hiểu bị động, chủ ngữ nhận tác động. Đây là dấu hiệu bề mặt, chưa phải phân tích cú pháp đầy đủ.", example: "The report was reviewed by a colleague.", translation: "Bản báo cáo được một đồng nghiệp xem xét.", question: "Nếu hiểu theo câu bị động, chủ ngữ có vai trò gì?", choices: ["Nhận tác động của hành động", "Luôn thực hiện hành động", "Đánh dấu từ để hỏi"] },
  },
  {
    structure: "look forward to + gerund",
    pattern: /\b(?:look|looks|looked|looking)\s+forward\s+to\s+\w+ing\b/i,
    en: { explanation: "Look forward to means anticipate positively; to is a preposition here and can take a gerund.", example: "I look forward to hearing from you.", translation: "I look forward to hearing from you.", question: "Which form can follow look forward to?", choices: ["A gerund (-ing form)", "A bare infinitive only", "A past tense verb only"] },
    vi: { explanation: "Look forward to nghĩa là mong chờ. To ở đây là giới từ, nên có thể đi với danh từ hoặc V-ing, không phải động từ nguyên mẫu.", example: "I look forward to hearing from you.", translation: "Tôi mong nhận được tin từ bạn.", question: "Dạng nào có thể đứng sau look forward to?", choices: ["Danh động từ (V-ing)", "Chỉ động từ nguyên mẫu", "Chỉ động từ chia quá khứ"] },
  },
  {
    structure: "do/does/did + not + base verb",
    pattern: /\b(?:do|does|did)\s+not\s+[a-z]+\b|\b(?:don|doesn|didn)['’]t\s+[a-z]+\b/i,
    en: { explanation: "Do/does/did carries tense and agreement in a negative clause; the main verb takes its base form. Not negates that verb.", example: "The server does not store passwords.", translation: "The server does not store passwords.", question: "What happens to the main verb after does not?", choices: ["It takes its base form", "It must end in -s", "It must end in -ed"] },
    vi: { explanation: "Do/does/did mang dấu hiệu thì và hòa hợp chủ ngữ trong mệnh đề phủ định; động từ chính ở dạng nguyên mẫu. Not phủ định hành động đó.", example: "The server does not store passwords.", translation: "Máy chủ không lưu mật khẩu.", question: "Động từ chính sau does not ở dạng nào?", choices: ["Dạng nguyên mẫu", "Bắt buộc thêm -s", "Bắt buộc thêm -ed"] },
  },
  {
    structure: "contrastive negation: X, not Y",
    pattern: /\b(?:at\s+)?\d+(?:[.:,]\d+)?(?:\s*(?:%|kilograms?|grams?|meters?|metres?|kg|km|degrees?))?\s*,\s*not\s+(?:at\s+)?\d+(?:[.:,]\d+)?\b/i,
    en: { explanation: "Not introduces a correction here: the first value is asserted and the second is explicitly rejected. Keep both values and the negation when translating.", example: "The bus leaves at 8:10, not 8:30.", translation: "The bus leaves at 8:10, not 8:30.", question: "What does not do in this numerical contrast?", choices: ["Rejects the second value", "Offers a second equally valid option", "Adds the two values"] },
    vi: { explanation: "Not ở đây đính chính thông tin: giá trị đầu được khẳng định, giá trị sau bị loại trừ. Khi dịch phải giữ cả hai giá trị và nghĩa phủ định.", example: "The bus leaves at 8:10, not 8:30.", translation: "Xe buýt rời bến lúc 8:10, không phải 8:30.", question: "Not có tác dụng gì trong cấu trúc đính chính số liệu này?", choices: ["Loại trừ giá trị thứ hai", "Đưa ra hai lựa chọn cùng đúng", "Cộng hai giá trị"] },
  },
  {
    structure: "present progressive candidate: be + -ing",
    pattern: /\b(?:am|is|are)\s+(?:not\s+)?(?:working|studying|reading|writing|running|waiting|talking|learning|playing|cooking|walking|listening|speaking)\b/i,
    en: { explanation: "A present form of be followed by an activity verb ending in -ing suggests present progressive, often an ongoing activity.", example: "They are studying now.", translation: "They are studying now.", question: "Which construction is a clue to present progressive?", choices: ["Present be + -ing verb", "Did + base verb", "Should have + participle"] },
    vi: { explanation: "Be ở hiện tại đi với động từ hoạt động dạng V-ing là dấu hiệu của hiện tại tiếp diễn, thường diễn đạt hành động đang xảy ra.", example: "They are studying now.", translation: "Họ đang học.", question: "Dấu hiệu nào gợi ý thì hiện tại tiếp diễn?", choices: ["Be ở hiện tại + V-ing", "Did + động từ nguyên mẫu", "Should have + quá khứ phân từ"] },
  },
  {
    structure: "simple present candidate: third-person singular -s",
    pattern: /^(?:the\s+[a-z]+(?:\s+[a-z]+)?|he|she|it)\s+(?:uses|leaves|blocks|stores|weighs|works|contains|provides|needs|requires|collects|sends|receives|reads|writes|opens|closes|starts|ends|moves)\b/i,
    en: { explanation: "A singular subject followed by a familiar -s verb is a clue to simple present, often used for facts, habits or schedules.", example: "The sensor measures temperature.", translation: "The sensor measures temperature.", question: "Why can a regular verb have -s in simple present?", choices: ["The subject is third-person singular", "The sentence is always in the past", "The verb is an infinitive after a modal"] },
    vi: { explanation: "Chủ ngữ số ít đi trước động từ quen thuộc có đuôi -s là dấu hiệu hiện tại đơn; thường dùng cho sự thật, thói quen hoặc lịch trình.", example: "The sensor measures temperature.", translation: "Cảm biến đo nhiệt độ.", question: "Vì sao động từ thường thêm -s trong hiện tại đơn?", choices: ["Chủ ngữ là ngôi thứ ba số ít", "Câu luôn ở quá khứ", "Động từ đứng sau động từ khuyết thiếu"] },
  },
];

export function studyGrammar(sentence: string, vietnamese: boolean) {
  const matches = rules.flatMap(rule => {
    const evidence = sentence.match(rule.pattern)?.[0];
    if (!evidence) return [];
    const copy = vietnamese ? rule.vi : rule.en;
    return [{ structure: rule.structure, explanation: copy.explanation,
      whyHere: vietnamese ? "Dấu hiệu trích nguyên văn từ câu đã chọn:" : "Surface clue quoted from the selected sentence:",
      evidence, example: copy.example, exampleTranslation: vietnamese ? copy.translation : "",
      practice: { question: copy.question, choices: [...copy.choices], correctAnswer: 0, explanation: copy.explanation } }];
  });
  // Avoid presenting a nested progressive surface clue as a second tense.
  return matches.some(item => item.structure === "present perfect progressive")
    ? matches.filter(item => !item.structure.startsWith("present progressive")) : matches;
}
