// Independent references written before actual model inference. No hosted API.
import { pipeline } from '@huggingface/transformers';
import { correctKnownTranslation, preservesSubtitleFacts, modelSemanticWarning } from '../src/lib/ai/local-translation.ts';
import { sentenceRuleSuggestion } from '../src/lib/ai/sentence-translation-choice.ts';
const cases=[
 ['regression','The train leaves at 7:15, not 7:50.','Tàu khởi hành lúc 7:15, không phải 7:50.'],
 ['regression','The sample weighs 4.2 milligrams, not 42 milligrams.','Mẫu nặng 4,2 miligam, không phải 42 miligam.'],
 ['regression','The router did not forward the packet.','Bộ định tuyến đã không chuyển tiếp gói tin.'],
 ['new','The cooling fan did not start when the temperature reached 45 degrees Celsius.','Quạt làm mát đã không khởi động khi nhiệt độ đạt 45 độ C.'],
 ['new','The observation begins at 9:35 p.m., not 9:15 p.m.','Buổi quan sát bắt đầu lúc 21:35, không phải 21:15.'],
 ['new','The filter removes particles larger than 0.8 micrometers.','Bộ lọc loại bỏ các hạt lớn hơn 0,8 micromet.'],
 ['new','The infrared spectrometer measures wavelengths, not the mass of the rocks.','Máy quang phổ hồng ngoại đo bước sóng, chứ không đo khối lượng của đá.'],
 ['new','The backup is encrypted even when the network is disconnected.','Bản sao lưu được mã hóa ngay cả khi mạng bị ngắt kết nối.'],
];
for(const [id,options] of [['OptimaMT/en-vi',{}],['Xenova/m2m100_418M',{src_lang:'en',tgt_lang:'vi'}]]){
 const model=await pipeline('translation',id,{dtype:'q8',device:'cpu'});
 try{for(const [category,source,reference] of cases){
 const [{translation_text:raw}]=await model(source,options);
 const corrected=correctKnownTranslation(source,raw),facts=preservesSubtitleFacts(source,corrected),warning=modelSemanticWarning(source,corrected);
 const rule=sentenceRuleSuggestion(source,'English','Vietnamese');
 console.log('BENNU_HOLDOUT '+JSON.stringify({category,id,source,reference,raw,corrected,facts,warning:warning??null,shown:rule?.translation??(facts&&!warning?corrected:null)}));
 }}finally{await model.dispose();}
}
