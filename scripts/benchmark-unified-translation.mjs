// Original sentence fixtures, CPU ONNX inference only; no hosted AI.
import { pipeline } from '@huggingface/transformers';
import { sentenceRuleSuggestion } from '../src/lib/ai/sentence-translation-choice.ts';
import { correctKnownTranslation, modelSemanticWarning, preservesSubtitleFacts } from '../src/lib/ai/local-translation.ts';
const cases=[
 ['The telescope uses a mirror.','Kính thiên văn sử dụng một tấm gương.',[]],
 ['The train leaves at 7:15, not 7:50.','Tàu khởi hành lúc 7:15, không phải 7:50.',[]],
 ['The firewall blocks unauthorized network traffic.','Tường lửa chặn lưu lượng mạng trái phép.',[]],
 ["The server doesn't store encrypted passwords.",'Máy chủ không lưu trữ mật khẩu đã mã hóa.',[]],
 ['The sensor detects heat.','Cảm biến phát hiện nhiệt.',[]],
 ['The bus leaves at 18:35, not 18:45.','Xe buýt khởi hành lúc 18:35, không phải 18:45.',[]],
 ['The sample contains 7.25 grams of sand.','Mẫu chứa 7,25 gam cát.',[]],
 ['The current is too high.','Dòng điện quá lớn.',['The battery supplies voltage.']],
 ['The charge is zero.','Phí bằng không.',['The billing invoice was issued.']],
 ['The charge is zero.','Điện tích bằng không.',['The proton has a positive electric charge.']],
 ['Do not open the door until the train stops.','Đừng mở cửa cho đến khi tàu dừng.',[]],
 ['The river bank was flooded after heavy rain.','Bờ sông bị ngập sau trận mưa lớn.',[]],
 ['The sensor measured 3.75 volts, not 37.5 volts.','Cảm biến đo được 3,75 vôn, không phải 37,5 vôn.',[]],
];
for(const [id,options] of [['OptimaMT/en-vi',{}],['Xenova/m2m100_418M',{src_lang:'en',tgt_lang:'vi'}]]){
 const model=await pipeline('translation',id,{dtype:'q8',device:'cpu'});
 try{
   for(const [source,reference,nearby] of cases){
      const [out]=await model(source,options);
      const raw=out.translation_text,primary=correctKnownTranslation(source,raw);
      const rule=sentenceRuleSuggestion(source,'English','Vietnamese',nearby);
      const blocked=!preservesSubtitleFacts(source,primary)||!!modelSemanticWarning(source,primary);
      console.log('UNIFIED_COMPARE '+JSON.stringify({id,source,reference,nearby,raw,corrected:primary,blocked,preferred:rule?.translation??(blocked?null:primary),kind:rule?.kind??(blocked?'blocked':'model')}));
   }
 }finally{await model.dispose();}
}
