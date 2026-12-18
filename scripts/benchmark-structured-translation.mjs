import { pipeline } from '@huggingface/transformers';
import { correctKnownTranslation, preservesSubtitleFacts } from '../src/lib/ai/local-translation.ts';
import { translateStructuredSentence } from '../src/lib/ai/structured-translation.ts';
// Original controlled samples. The second group uses new lexical combinations,
// quantities and times, not an independent population/accuracy benchmark.
const cases=[
 ['regression','The telescope uses a mirror.','Kính thiên văn sử dụng một tấm gương.'],
 ['regression','The train leaves at 7:15, not 7:50.','Tàu khởi hành lúc 7:15, không phải 7:50.'],
 ['regression','The firewall blocks unauthorized network traffic.','Tường lửa chặn lưu lượng mạng trái phép.'],
 ['regression','The sensor does not detect smoke.','Cảm biến không phát hiện khói.'],
 ['regression','The router forwards packets between networks.','Bộ định tuyến chuyển tiếp các gói tin giữa các mạng.'],
 ['regression','The package weighs 2.5 kilograms, not 25.','Kiện hàng nặng 2,5 kg, không phải 25 kg.'],
 ['regression','The pump operates at 12:05, not 12:50.','Máy bơm hoạt động lúc 12:05, không phải 12:50.'],
 ['regression','The sample contains 1.5 grams of salt.','Mẫu chứa 1,5 gam muối.'],
 ['new','The firewall does not block incoming connections.','Tường lửa không chặn các kết nối đến.'],
 ['new','The router forwards packets to the next hop.','Bộ định tuyến chuyển tiếp các gói tin đến nút kế tiếp.'],
 ['new',"The smoke detector doesn't detect smoke.",'Máy dò khói không phát hiện khói.'],
 ['new','The parcel weighs 3.75 kilograms, not 37.','Kiện hàng nặng 3,75 kg, không phải 37 kg.'],
 ['new','The meeting starts at 09:20, not at 09:40.','Cuộc họp bắt đầu lúc 09:20, không phải 09:40.'],
 ['new','The sample contains 3.25 grams of sugar.','Mẫu chứa 3,25 gam đường.'],
 ['new','The camera uses a lens.','Máy ảnh sử dụng một thấu kính.'],
 ['abstain','The firewall sometimes blocks incoming connections.','Tường lửa đôi khi chặn các kết nối đến.'],
 ['abstain','The river bank was flooded after heavy rain.','Bờ sông bị ngập sau trận mưa lớn.'],
 ['abstain','The telescope uses a mirror?','Kính thiên văn sử dụng một tấm gương à?'],
];
const model=await pipeline('translation','OptimaMT/en-vi',{dtype:'q8',device:'cpu'});
try{
 for(const [group,source,reference] of cases){
  const [result]=await model(source);
  const raw=result.translation_text,displayed=correctKnownTranslation(source,raw);
  const rule=translateStructuredSentence(source,'English','Vietnamese');
  console.log('STRUCTURED ACTUAL '+JSON.stringify({group,source,reference,raw,primary:displayed,primaryPass:preservesSubtitleFacts(source,displayed),rule:rule?.translation??null,rulePass:rule?preservesSubtitleFacts(source,rule.translation):null}));
 }
}finally{await model.dispose();}
