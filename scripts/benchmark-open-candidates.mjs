// CPU-only inference on authored, non-user data. No hosted inference or weights distributed.
import { pipeline } from '@huggingface/transformers';
import { sentenceRuleSuggestion } from '../src/lib/ai/sentence-translation-choice.ts';
import { correctKnownTranslation, modelSemanticWarning, preservesSubtitleFacts } from '../src/lib/ai/local-translation.ts';
const cases = [
 ['regression','The telescope uses a mirror.','Kính thiên văn sử dụng một tấm gương.'],
 ['regression','The train leaves at 7:15, not 7:50.','Tàu khởi hành lúc 7:15, không phải 7:50.'],
 ['regression','The server never sends private keys.','Máy chủ không bao giờ gửi khóa riêng.'],
 ['regression','The motor draws 8 amperes, not 18 amperes.','Động cơ tiêu thụ dòng điện 8 ampe, không phải 18 ampe.'],
 ['regression','The sample weighs 4.2 milligrams, not 42 milligrams.','Mẫu nặng 4,2 miligam, không phải 42 miligam.'],
 ['regression','The pump stopped at 11:40 p.m.','Máy bơm dừng lúc 23:40.'],
 ['regression','The technician replaced the faulty circuit breaker.','Kỹ thuật viên đã thay cầu dao bị hỏng.'],
 ['regression','The router sometimes forwards multicast packets.','Bộ định tuyến đôi khi chuyển tiếp các gói tin đa hướng.'],
 ['new','The backup failed because the disk was full.','Bản sao lưu thất bại vì ổ đĩa đã đầy.'],
 ['new','The alarm did not sound when the temperature rose.','Chuông báo động đã không reo khi nhiệt độ tăng.'],
 ['new','The lab opens at 9:25 a.m. and closes at 4:10 p.m.','Phòng thí nghiệm mở cửa lúc 9:25 sáng và đóng cửa lúc 16:10.'],
 ['new','The battery supplies 12 volts, not 24 volts.','Pin cung cấp 12 vôn, không phải 24 vôn.'],
 ['new','The pressure fell from 82 to 76 kilopascals.','Áp suất giảm từ 82 xuống 76 kilopascal.'],
 ['new','The sensor records 0.75 milligrams of dust every hour.','Cảm biến ghi nhận 0,75 miligam bụi mỗi giờ.'],
 ['new','The technician did not replace the fuse.','Kỹ thuật viên đã không thay cầu chì.'],
 ['new','The certificate expires before the maintenance window begins.','Chứng chỉ hết hạn trước khi bắt đầu khoảng thời gian bảo trì.'],
 ['new','The switch controls the ceiling fan, not the light.','Công tắc điều khiển quạt trần, không phải đèn.'],
 ['new','The river bank is covered with wet sand.','Bờ sông phủ đầy cát ướt.'],
 ['new','The encrypted file cannot be opened without the private key.','Không thể mở tệp đã mã hóa nếu không có khóa riêng.'],
 ['new','The update takes less than 15 minutes.','Bản cập nhật mất chưa đến 15 phút.'],
 ['new','The sample contains 3.75 grams of salt.','Mẫu chứa 3,75 gam muối.'],
 ['new','The router did not forward the packets.','Bộ định tuyến đã không chuyển tiếp các gói tin.']
];
const configs=[
 ['OptimaMT/en-vi','translation',{},s=>s],
 ['Xenova/m2m100_418M','translation',{src_lang:'en',tgt_lang:'vi'},s=>s],
 ['huuquyet/envit5-translation','text2text-generation',{max_new_tokens:128},s=>'en: '+s],
 ['huuquyet/vinai-translate-en2vi-v2','translation',{src_lang:'en_XX',tgt_lang:'vi_VN',max_new_tokens:128},s=>s]
];
for (const [id,task,options,input] of configs) {
 let model;
 try {
  model=await pipeline(task,id,{dtype:'q8',device:'cpu'});
  for(const [group,source,reference] of cases){
   const t=performance.now();
   const [out]=await model(input(source),options);
   const raw=out.translation_text??out.generated_text??'';
   const clean=id.includes('envit5')?raw.replace(/^vi:\s*/i,''):raw;
   const corrected=correctKnownTranslation(source,clean);
   const rule=sentenceRuleSuggestion(source,'English','Vietnamese');
   const warning=modelSemanticWarning(source,corrected),facts=preservesSubtitleFacts(source,corrected);
   console.log('CANDIDATE_AUDIT '+JSON.stringify({id,group,source,reference,raw,clean,corrected,facts,warning:warning??null,shown:rule?.translation??(facts&&!warning?corrected:null),kind:rule?.kind??(facts&&!warning?'model':'blocked'),ms:Math.round(performance.now()-t)}));
  }
 }catch(error){console.log('CANDIDATE_ERROR '+JSON.stringify({id,error:String(error)}));if(!id.startsWith('huuquyet/'))throw error;}
 finally{if(model)await model.dispose();}
}
