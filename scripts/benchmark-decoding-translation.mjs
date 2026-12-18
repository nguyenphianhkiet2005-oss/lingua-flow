// Compare current free, local q8 model with constrained decoding; no service API.
import { pipeline } from '@huggingface/transformers';
import { correctKnownTranslation, preservesSubtitleFacts } from '../src/lib/ai/local-translation.ts';
const cases=[
 ['The telescope uses a mirror.','Kính thiên văn sử dụng một tấm gương.'],
 ['The train leaves at 7:15, not 7:50.','Tàu khởi hành lúc 7:15, không phải 7:50.'],
 ['Do not open the door until the train stops.','Đừng mở cửa cho đến khi tàu dừng.'],
 ['The package weighs 2.5 kilograms, not 25.','Kiện hàng nặng 2,5 kg, không phải 25 kg.'],
 ['The firewall blocks unauthorized network traffic.','Tường lửa chặn lưu lượng mạng trái phép.'],
 ['The temperature fell to minus 2.5 degrees Celsius.','Nhiệt độ giảm xuống âm 2,5 độ C.'],
 ['The firewall rejects packets from unknown sources.','Tường lửa từ chối các gói tin từ nguồn không xác định.'],
 ['The router forwards packets between networks.','Bộ định tuyến chuyển tiếp các gói tin giữa các mạng.'],
 ['The telescope','Kính thiên văn'],
 ['The package weighs','Kiện hàng nặng'],
];
const model=await pipeline('translation','OptimaMT/en-vi',{dtype:'q8',device:'cpu'});
for (const [source,reference] of cases) {
  for (const [method,options] of [['default',{}],['constrained',{num_beams:4,repetition_penalty:1.2,no_repeat_ngram_size:3,max_new_tokens:128}]]) {
    const [result]=await model(source,options);
    const raw=result.translation_text;
    const displayed=correctKnownTranslation(source,raw);
    console.log('DECODE '+JSON.stringify({source,reference,method,raw,displayed,passesFactCheck:preservesSubtitleFacts(source,displayed)}));
  }
}
await model.dispose();
