import { pipeline } from "@huggingface/transformers";

const sentences = [
  "I should have studied harder.",
  "If I had known, I would have helped you.",
  "The book was written by a famous author.",
  "She has been working here for three years.",
  "I am looking forward to meeting you.",
  "The train leaves at seven tomorrow morning.",
  "Could you explain this phrase to me?",
  "I do not agree with that conclusion.",
  "They were invited to the conference last week.",
  "If it rains, we will stay at home.",
  "He has already finished his homework.",
  "Why did you leave so early?",
  "This soup tastes better with a little salt.",
  "We might need to postpone the meeting.",
  "She is used to waking up before sunrise.",
  "That movie was surprisingly good.",
  "I have been waiting for you forever.",
  "The word bank can mean a financial institution or the side of a river.",
  "Hang on a second, I will be right back.",
  "Please keep an eye on my bag while I get some water.",
];

const coldStart = performance.now();
const translator = await pipeline("translation", "OptimaMT/en-vi", { dtype: "q8" });
const results = [];
for (const sentence of sentences) {
  const started = performance.now();
  const [result] = await translator(sentence);
  results.push({ sentence, translation: result.translation_text, warmMs: Math.round(performance.now() - started) });
}

const warmTimes = results.map(({ warmMs }) => warmMs);
console.log(JSON.stringify({
  model: "OptimaMT/en-vi",
  dtype: "q8",
  coldStartMs: Math.round(performance.now() - coldStart),
  averageWarmMs: Math.round(warmTimes.reduce((sum, value) => sum + value, 0) / warmTimes.length),
  results,
}, null, 2));
