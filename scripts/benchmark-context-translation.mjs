// Free local-model benchmark: compare split cue translation against complete sentence translation.
import { pipeline } from '@huggingface/transformers';
import { correctKnownTranslation, preservesSubtitleFacts } from '../src/lib/ai/local-translation.ts';

const cases = [
  [['The telescope','uses a mirror.'],'Kính thiên văn sử dụng một tấm gương.'],
  [['The train leaves at 7:15,','not 7:50.'],'Tàu khởi hành lúc 7:15, không phải 7:50.'],
  [['Do not open','the door until the train stops.'],'Đừng mở cửa cho đến khi tàu dừng.'],
  [['The package weighs','2.5 kilograms, not 25.'],'Kiện hàng nặng 2,5 kg, không phải 25 kg.'],
  [['The firewall blocks','unauthorized network traffic.'],'Tường lửa chặn lưu lượng mạng trái phép.'],
  [['We sat on the river bank','and watched the boats.'],'Chúng tôi ngồi trên bờ sông và ngắm thuyền.'],
  [['The temperature fell','to minus 2.5 degrees Celsius.'],'Nhiệt độ giảm xuống âm 2,5 độ C.'],
];
const model = await pipeline('translation','OptimaMT/en-vi',{dtype:'q8',device:'cpu'});
for (const [parts,reference] of cases) {
  const translate = async (text) => (await model(text))[0].translation_text;
  const source = parts.join(' ');
  const split = [];
  for (const part of parts) split.push(await translate(part));
  const raw = await translate(source);
  const joined = correctKnownTranslation(source,raw);
  console.log('CONTEXT '+JSON.stringify({source,reference,split,raw,joined,passesFactCheck:preservesSubtitleFacts(source,joined)}));
}
await model.dispose();
