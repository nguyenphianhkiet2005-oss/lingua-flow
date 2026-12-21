// Original holdout sentences; actual local CPU inference, no hosted API.
import { pipeline } from '@huggingface/transformers';
import { sentenceRuleSuggestion } from '../src/lib/ai/sentence-translation-choice.ts';
import { correctKnownTranslation, modelSemanticWarning, preservesSubtitleFacts } from '../src/lib/ai/local-translation.ts';
const cases=[
  [
    "The telescope uses a mirror.",
    "Kính thiên văn sử dụng một tấm gương."
  ],
  [
    "The train leaves at 7:15, not 7:50.",
    "Tàu khởi hành lúc 7:15, không phải 7:50."
  ],
  [
    "The router did not forward the packet.",
    "Bộ định tuyến đã không chuyển tiếp gói tin."
  ],
  [
    "The server never sends private keys.",
    "Máy chủ không bao giờ gửi khóa riêng."
  ],
  [
    "The seminar begins at 16:20, not 16:55.",
    "Hội thảo bắt đầu lúc 16:20, không phải 16:55."
  ],
  [
    "The motor draws 8 amperes, not 18 amperes.",
    "Động cơ tiêu thụ dòng điện 8 ampe, không phải 18 ampe."
  ],
  [
    "The tank holds 24 liters of water.",
    "Bồn chứa 24 lít nước."
  ],
  [
    "The password expires after 90 days.",
    "Mật khẩu hết hạn sau 90 ngày."
  ],
  [
    "The technician replaced the faulty circuit breaker.",
    "Kỹ thuật viên đã thay cầu dao bị hỏng."
  ],
  [
    "The switch is not connected to the router.",
    "Bộ chuyển mạch không được kết nối với bộ định tuyến."
  ],
  [
    "Do not disconnect the device before the update finishes.",
    "Đừng ngắt kết nối thiết bị trước khi bản cập nhật hoàn tất."
  ],
  [
    "The sample weighs 4.2 milligrams, not 42 milligrams.",
    "Mẫu nặng 4,2 miligam, không phải 42 miligam."
  ],
  [
    "The pump stopped at 11:40 p.m.",
    "Máy bơm dừng lúc 23:40."
  ]
,
  ["The router did not forward a packet.","Bộ định tuyến đã không chuyển tiếp một gói tin."],
  ["The router forwarded the packets.","Bộ định tuyến đã chuyển tiếp các gói tin."],
  ["The router does not forward multicast packets.","Bộ định tuyến không chuyển tiếp các gói tin đa hướng."],
  ["The temporary password expires after 12 hours.","Mật khẩu tạm thời hết hạn sau 12 giờ."],
  ["The password does not expire after 7 days.","Mật khẩu không hết hạn sau 7 ngày."],
  ["The password expires after 45 days.","Mật khẩu hết hạn sau 45 ngày."],
  ["The network switch is connected to the router.","Bộ chuyển mạch được kết nối với bộ định tuyến."],
  ["The switch was not connected to the firewall.","Bộ chuyển mạch đã không được kết nối với tường lửa."],
  ["Do not disconnect the cable before the installation finishes.","Đừng ngắt kết nối cáp trước khi quá trình cài đặt hoàn tất."],
  ["Do not disconnect the device until the update finishes.","Đừng ngắt kết nối thiết bị cho đến khi bản cập nhật hoàn tất."],
  ["The switch controls the lamp.","Công tắc điều khiển đèn."],
  ["The router sometimes forwards multicast packets.","Bộ định tuyến đôi khi chuyển tiếp các gói tin đa hướng."],
  ["The temporary password expires after 12 hours unless it is renewed.","Mật khẩu tạm thời hết hạn sau 12 giờ trừ khi được gia hạn."],
  ["The train leaves at 6:12, not 6:42.","Tàu khởi hành lúc 6:12, không phải 6:42."],
  ["The sample contains 6.25 grams of salt.","Mẫu chứa 6,25 gam muối."]
];
for(const [id,options] of [['OptimaMT/en-vi',{}],['Xenova/m2m100_418M',{src_lang:'en',tgt_lang:'vi'}]]){
 const model=await pipeline('translation',id,{dtype:'q8',device:'cpu'});
 try{
  for(const [source,reference] of cases){
   const [out]=await model(source,options);
   const raw=out.translation_text,corrected=correctKnownTranslation(source,raw);
   const rule=sentenceRuleSuggestion(source,'English','Vietnamese');
   const warning=modelSemanticWarning(source,corrected);
   const facts=preservesSubtitleFacts(source,corrected);
   console.log('TECHNICAL_RELATION_AUDIT '+JSON.stringify({id,source,reference,raw,corrected,facts,warning:warning??null,shown:rule?.translation??(facts&&!warning?corrected:null),kind:rule?.kind??(facts&&!warning?'model':'blocked')}));
  }
 }finally{await model.dispose();}
}
