// Real CPU inference on original split sentences; reference is human-authored,
// not a population accuracy benchmark. No API inference calls.
import { pipeline } from '@huggingface/transformers';
import { correctKnownTranslation, preservesSubtitleFacts } from '../src/lib/ai/local-translation.ts';
import { translateStructuredSentence } from '../src/lib/ai/structured-translation.ts';
const cases=[
 ['regression',['The telescope','uses a mirror.'],'Kính thiên văn sử dụng một tấm gương.'],
 ['regression',['The train leaves at 7:15,','not 7:50.'],'Tàu khởi hành lúc 7:15, không phải 7:50.'],
 ['regression',['The server does not accept','connections from outside the network.'],'Máy chủ không chấp nhận kết nối từ bên ngoài mạng.'],
 ['regression',['The package weighs','2.5 kilograms, not 25.'],'Kiện hàng nặng 2,5 kg, không phải 25 kg.'],
 ['regression',['The firewall blocks','unauthorized network traffic.'],'Tường lửa chặn lưu lượng mạng trái phép.'],
 ['new',['The bus leaves at 08:05,','not at 08:50.'],'Xe buýt khởi hành lúc 08:05, không phải 08:50.'],
 ['new',['The parcel weighs 4.25','kilograms, not 42.'],'Kiện hàng nặng 4,25 kg, không phải 42 kg.'],
 ['new',['The sample contains','2.75 grams','of sand.'],'Mẫu chứa 2,75 gam cát.'],
 ['new',['The router forwards','packets to the next hop.'],'Bộ định tuyến chuyển tiếp các gói tin đến nút kế tiếp.'],
 ['new',['The smoke detector does not','detect smoke.'],'Máy dò khói không phát hiện khói.'],
 ['uncovered',['The river bank','was flooded after heavy rain.'],'Bờ sông bị ngập sau trận mưa lớn.'],
 ['uncovered',['Do not open','the door until the train stops.'],'Không mở cửa cho đến khi tàu dừng.'],
 ['uncovered',['The motor consumes 3.5 watts,','not 35.'],'Động cơ tiêu thụ 3,5 watt, không phải 35 watt.'],
 ['uncovered',['We saw the bright star','through a small optical instrument.'],'Chúng tôi nhìn thấy ngôi sao sáng qua một dụng cụ quang học nhỏ.'],
];
const model=await pipeline('translation','OptimaMT/en-vi',{dtype:'q8',device:'cpu'});
try{
 for(const [category,parts,reference] of cases){
  const source=parts.join(' ');
  const fragmentOutputs=[];
  for(const part of parts){
   const [{translation_text:out}]=await model(part);
   const displayed=correctKnownTranslation(part,out);
   fragmentOutputs.push({raw:out,displayed,pass:preservesSubtitleFacts(part,displayed)});
  }
  const [{translation_text:raw}]=await model(source);
  const joined=correctKnownTranslation(source,raw);
  const rule=translateStructuredSentence(source,'English','Vietnamese')?.translation;
  console.log('JOINED_ACTUAL '+JSON.stringify({category,parts,reference,fragmentOutputs,raw,joined,joinedPass:preservesSubtitleFacts(source,joined),rule,rulePass:rule?preservesSubtitleFacts(source,rule):undefined}));
 }
}finally{await model.dispose();}
