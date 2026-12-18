// Public model inference on CPU; no API calls to hosted inference services.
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
 ['The server does not accept connections from outside the network.','Máy chủ không chấp nhận kết nối từ bên ngoài mạng.'],
 ['The river bank was flooded after heavy rain.','Bờ sông bị ngập sau trận mưa lớn.'],
 ['The telescope','Kính thiên văn'],
 ['The package weighs','Kiện hàng nặng'],
];

for (const [modelId,options] of [['OptimaMT/en-vi',{}],['Xenova/m2m100_418M',{src_lang:'en',tgt_lang:'vi'}]]) {
 const start=performance.now();
 const model=await pipeline('translation',modelId,{dtype:'q8',device:'cpu'});
 console.log('INIT '+JSON.stringify({modelId,ms:Math.round(performance.now()-start)}));
 for (const [source,reference] of cases) {
  const begin=performance.now();
  const [result]=await model(source,options);
  const raw=result.translation_text.trim();
  const displayed=correctKnownTranslation(source,raw);
  console.log('COMPARE '+JSON.stringify({source,reference,modelId,raw,displayed,passesFactCheck:preservesSubtitleFacts(source,displayed),ms:Math.round(performance.now()-begin)}));
 }
 await model.dispose();
}
