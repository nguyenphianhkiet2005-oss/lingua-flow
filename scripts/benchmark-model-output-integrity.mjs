// Actual CPU output from existing free models, unedited source and references.
import { pipeline } from '@huggingface/transformers';
import { correctKnownTranslation, preservesSubtitleFacts, modelSemanticWarning } from '../src/lib/ai/local-translation.ts';
const cases=[
 ['publisher','OTES','OTES (máy quang phổ phát xạ nhiệt)'],
 ['publisher','hold heat and then later release them and this tells us a lot about the','giữ nhiệt rồi giải phóng nhiệt, và điều này cho chúng ta biết nhiều về'],
 ['publisher','surface structure as well as the composition. So combined these two','cấu trúc bề mặt cũng như thành phần. Vì vậy, khi kết hợp hai'],
 ['fresh-label','HVAC','hệ thống sưởi, thông gió và điều hòa không khí'],
 ['fresh-negation','The alarm must not sound while the chamber is empty.','Còi báo động không được kêu khi buồng đang trống.'],
 ['fresh-clock','The technician arrived at 4:35 p.m., not 4:55 p.m.','Kỹ thuật viên đến lúc 16:35, không phải 16:55.'],
 ['fresh-measure','The filter traps particles larger than 1.4 micrometers.','Bộ lọc giữ lại các hạt lớn hơn 1,4 micromet.'],
 ['fresh-technical','The DNS resolver caches the response until the record expires.','Trình phân giải DNS lưu phản hồi vào bộ nhớ đệm cho đến khi bản ghi hết hạn.'],
 ['intentional-repeat','Wait, wait, wait, wait!','Chờ, chờ, chờ, chờ!'],
 ['regression','The sample contains 2.75 grams of sand.','Mẫu chứa 2,75 gam cát.'],
 ['regression','The train leaves at 7:15, not 7:50.','Tàu khởi hành lúc 7:15, không phải 7:50.']
];
for(const [id,options] of [['OptimaMT/en-vi',{}],['Xenova/m2m100_418M',{src_lang:'en',tgt_lang:'vi'}]]){
 const model=await pipeline('translation',id,{dtype:'q8',device:'cpu'});
 try{for(const [category,source,reference] of cases){
  const [{translation_text:raw}]=await model(source,options);
  const corrected=correctKnownTranslation(source,raw),facts=preservesSubtitleFacts(source,corrected),warning=modelSemanticWarning(source,corrected);
  console.log('INTEGRITY_MODEL '+JSON.stringify({category,id,source,reference,raw,corrected,facts,warning:warning??null,shown:facts&&!warning?corrected:null}));
 }}finally{await model.dispose()}
}
