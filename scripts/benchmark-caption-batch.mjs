import { pipeline } from '@huggingface/transformers';
import { correctKnownTranslation, preservesSubtitleFacts } from '../src/lib/ai/local-translation.ts';
const cases=[
 ['The telescope uses a mirror.','Kính thiên văn sử dụng một tấm gương.'],
 ['The train leaves at 7:15, not 7:50.','Tàu khởi hành lúc 7:15, không phải 7:50.'],
 ['The pump operates at 12:05, not 12:50.','Máy bơm hoạt động lúc 12:05, không phải 12:50.'],
 ['The sensor does not detect smoke.','Cảm biến không phát hiện khói.'],
 ['The sample contains 1.5 grams of salt.','Mẫu chứa 1,5 gam muối.'],
 ['The firewall blocks unauthorized network traffic.','Tường lửa chặn lưu lượng mạng trái phép.'],
 ['The package weighs 2.5 kilograms, not 25.','Kiện hàng nặng 2,5 kg, không phải 25 kg.'],
];
for(const [method,id,revision,options] of [['OptimaMT','OptimaMT/en-vi',undefined,{}],['M2M100','Xenova/m2m100_418M','9c374f0b7aca709787cea97b047bfbbd1559d177',{src_lang:'en',tgt_lang:'vi'}]]) {
 const model=await pipeline('translation',id,{dtype:'q8',device:'cpu',...(revision?{revision}:{})});
 try {for(const [source,reference] of cases) {
  const [result]=await model(source,options);
  const raw=result.translation_text,displayed=correctKnownTranslation(source,raw);
  console.log('CAPTION MODEL '+JSON.stringify({method,source,reference,raw,displayed,passes:preservesSubtitleFacts(source,displayed)}));
 }}finally{await model.dispose();}
}
