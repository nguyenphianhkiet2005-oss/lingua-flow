// Real on-CPU models, no hosted inference service. Original challenge sentences.
import { pipeline } from '@huggingface/transformers';
import { correctKnownTranslation, preservesSubtitleFacts } from '../src/lib/ai/local-translation.ts';
import {translateContextualSentence} from '../src/lib/ai/contextual-translation.ts';
const cases=[
 ['regression','The telescope uses a mirror.','','Kính thiên văn sử dụng một tấm gương.'],
 ['regression','The train leaves at 7:15, not 7:50.','','Tàu khởi hành lúc 7:15, không phải 7:50.'],
 ['regression','The server does not accept connections from outside the network.','','Máy chủ không chấp nhận kết nối từ bên ngoài mạng.'],
 ['regression','The package weighs 2.5 kilograms, not 25.','','Kiện hàng nặng 2,5 kg, không phải 25 kg.'],
 ['regression','The firewall blocks unauthorized network traffic.','','Tường lửa chặn lưu lượng mạng trái phép.'],
 ['new','The current is too high.','An electrical circuit is connected to a battery.','Dòng điện quá lớn.'],
 ['new','The bank was flooded.','Heavy rain caused the river to overflow.','Bờ sông bị ngập.'],
 ['new','The bank was closed.','The customer wanted to deposit money.','Ngân hàng đã đóng cửa.'],
 ['new','Close the port.','The network administrator found an unused TCP service.','Hãy đóng cổng.'],
 ['new','The charge is negative.','We are discussing the electron in physics.','Điện tích là âm.'],
 ['new','The port is open.','The ship entered the harbor.','Cảng đang mở cửa.'],
 ['new','The current is low.','The voltage across the resistor changed.','Dòng điện thấp.'],
 ['new','The charge is positive.','The proton is a subatomic particle.','Điện tích là dương.'],
 ['new','The server is not available until 08:05.','','Máy chủ chưa khả dụng cho đến 08:05.'],
 ['new','The motor consumes 3.5 watts, not 35.','','Động cơ tiêu thụ 3,5 watt, không phải 35 watt.'],
];
const primary=await pipeline('translation','OptimaMT/en-vi',{dtype:'q8',device:'cpu'});
try {
 for(const [group,source,context,reference] of cases){
  const out=(await primary(source))[0].translation_text;
  const displayed=correctKnownTranslation(source,out);
  console.log('CTX_BASE '+JSON.stringify({group,source,context,reference,raw:out,displayed,contextRule:translateContextualSentence(source,context?[context]:[],'English','Vietnamese')?.translation,facts:preservesSubtitleFacts(source,displayed)}));
 }
} finally {await primary.dispose();}
const modelId='onnx-community/Qwen2.5-0.5B-Instruct';
const model=await pipeline('text-generation',modelId,{dtype:'q4',device:'cpu'});
try{
 for(const [group,source,context,reference] of cases){
  const begin=performance.now();
  const messages=[{role:'system',content:'Translate the selected English sentence into natural Vietnamese. Use the context only to disambiguate meaning. Preserve all numbers, units, negation, technical terms and meaning. Return only the Vietnamese translation, no explanation.'},{role:'user',content:(context?'Context: '+context+'\n':'')+'Sentence: '+source}];
  const out=await model(messages,{max_new_tokens:100,do_sample:false,return_full_text:false});
  const raw=typeof out[0].generated_text==='string'?out[0].generated_text:out[0].generated_text.filter(message=>message.role==='assistant').at(-1)?.content??'';
  console.log('CTX_QWEN '+JSON.stringify({group,source,context,reference,raw,facts:preservesSubtitleFacts(source,raw),ms:Math.round(performance.now()-begin)}));
 }
}finally{await model.dispose();}
