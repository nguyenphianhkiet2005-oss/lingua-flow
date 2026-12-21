// Research only: public model download, no new product runtime or learner data.
import { pipeline } from '@huggingface/transformers';
import { correctKnownTranslation, modelSemanticWarning, preservesSubtitleFacts } from '../src/lib/ai/local-translation.ts';
import { sentenceRuleSuggestion } from '../src/lib/ai/sentence-translation-choice.ts';
export const cases=[
  [
    "regression",
    "The telescope uses a mirror.",
    "Kính thiên văn sử dụng một tấm gương."
  ],
  [
    "regression",
    "The train leaves at 7:15, not 7:50.",
    "Tàu khởi hành lúc 7:15, không phải 7:50."
  ],
  [
    "regression",
    "The lab opens at 9:25 a.m. and closes at 4:10 p.m.",
    "Phòng thí nghiệm mở cửa lúc 9:25 sáng và đóng cửa lúc 4:10 chiều."
  ],
  [
    "regression",
    "The encrypted file cannot be opened without the private key.",
    "Không thể mở tệp đã mã hóa nếu không có khóa riêng."
  ],
  [
    "new",
    "The clinic opens at 8:35 a.m. and closes at 6:20 p.m.",
    "Phòng khám mở cửa lúc 8:35 sáng và đóng cửa lúc 6:20 chiều."
  ],
  [
    "new",
    "The technician did not restart the machine after the alarm.",
    "Kỹ thuật viên đã không khởi động lại máy sau khi chuông báo động kêu."
  ],
  [
    "new",
    "The firewall allows traffic from the internal network but denies traffic from the internet.",
    "Tường lửa cho phép lưu lượng từ mạng nội bộ nhưng từ chối lưu lượng từ Internet."
  ],
  [
    "new",
    "The pressure increased from 94 to 108 kilopascals.",
    "Áp suất tăng từ 94 lên 108 kilopascal."
  ],
  [
    "new",
    "The charger supplies 9 volts, not 19 volts.",
    "Bộ sạc cung cấp 9 vôn, không phải 19 vôn."
  ],
  [
    "new",
    "The patient received 0.85 milligrams of the medicine.",
    "Bệnh nhân được dùng 0,85 miligam thuốc."
  ],
  [
    "new",
    "The nurse checked the patient's pulse before giving the medicine.",
    "Y tá kiểm tra mạch của bệnh nhân trước khi cho uống thuốc."
  ],
  [
    "new",
    "The certificate is valid until the end of next month.",
    "Chứng chỉ có hiệu lực đến cuối tháng sau."
  ],
  [
    "new",
    "The backup disk remains disconnected during the update.",
    "Ổ đĩa sao lưu vẫn được ngắt kết nối trong quá trình cập nhật."
  ],
  [
    "new",
    "The bridge crosses the river just below the dam.",
    "Cây cầu bắc qua sông ngay phía dưới con đập."
  ],
  [
    "new",
    "The current flows through the resistor, not the capacitor.",
    "Dòng điện chạy qua điện trở, không phải tụ điện."
  ],
  [
    "new",
    "The report shows a decrease of 6 percentage points, not 6 percent.",
    "Báo cáo cho thấy mức giảm 6 điểm phần trăm, không phải 6 phần trăm."
  ]
];
export function record(id, runtime, [group,source,reference], raw, ms){
 const clean=id.includes('envit5')?raw.replace(/^vi:\s*/i,''):raw;
 const corrected=correctKnownTranslation(source,clean);
 const rule=sentenceRuleSuggestion(source,'English','Vietnamese');
 const warning=modelSemanticWarning(source,corrected),facts=preservesSubtitleFacts(source,corrected);
 return {id,runtime,group,source,reference,raw,corrected,facts,warning:warning??null,shown:rule?.translation??(facts&&!warning?corrected:null),kind:rule?.kind??(facts&&!warning?'model':'blocked'),ms:Math.round(ms)};
}
if(process.argv[1] && new URL(import.meta.url).pathname===process.argv[1]){
 for(const [id,task,options,input] of [
  ['OptimaMT/en-vi','translation',{},s=>s],
  ['Xenova/m2m100_418M','translation',{src_lang:'en',tgt_lang:'vi'},s=>s],
  ['huuquyet/envit5-translation','text2text-generation',{max_new_tokens:128},s=>'en: '+s]
 ]){
  const model=await pipeline(task,id,{dtype:'q8',device:'cpu'});
  try{
   for(const row of cases){
    const t=performance.now(),[out]=await model(input(row[1]),options);
    console.log('HOLDOUT '+JSON.stringify(record(id,'cpu',row,out.translation_text??out.generated_text??'',performance.now()-t)));
   }
  }finally{await model.dispose();}
 }
}
