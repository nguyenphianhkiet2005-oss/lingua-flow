import { pipeline } from '@huggingface/transformers';
const cases=[
['The telescope uses a mirror.','Kính thiên văn sử dụng một tấm gương.'],
['The train leaves at 7:15, not 7:50.','Tàu khởi hành lúc 7:15, không phải 7:50.'],
['The river bank was flooded after heavy rain.','Bờ sông bị ngập sau trận mưa lớn.'],
['Do not open the door until the train stops.','Đừng mở cửa cho đến khi tàu dừng.'],
['We saw the bright star through a small optical instrument.','Chúng tôi nhìn thấy ngôi sao sáng qua một dụng cụ quang học nhỏ.'],
['The file was not encrypted before it was sent.','Tệp không được mã hóa trước khi được gửi.'],
['The sensor measured 3.75 volts, not 37.5 volts.','Cảm biến đo được 3,75 vôn, không phải 37,5 vôn.'],
['The bank approved her loan yesterday.','Ngân hàng đã chấp thuận khoản vay của cô ấy hôm qua.'],
['The firewall blocks unauthorized network traffic.','Tường lửa chặn lưu lượng mạng trái phép.'],
['No students failed the final exam.','Không có sinh viên nào trượt kỳ thi cuối kỳ.'],
['The battery contains no mercury.','Pin không chứa thủy ngân.'],
['The pressure dropped from 120 to 95 kilopascals.','Áp suất giảm từ 120 xuống 95 kilopascal.'],
];
for(const id of ['OptimaMT/en-vi','TigreGotico/opus-mt-en-vi-onnx','Xenova/opus-mt-en-vi','onnx-community/opus-mt-en-vi']){
try {
 const response=await fetch('https://huggingface.co/api/models/'+id);
 console.log('METADATA',id,response.status);
 if(!response.ok) continue;
 const data=await response.json(); console.log('MODEL',JSON.stringify({id,license:data.cardData?.license,files:data.siblings?.map(s=>s.rfilename)}));
 if(!data.siblings?.some(s=>s.rfilename==='tokenizer.json')||!data.siblings?.some(s=>s.rfilename.includes('quantized')))continue;
 const model=await pipeline('translation',id,{dtype:'q8',device:'cpu'});
 for(const [source,reference] of cases) {
  for(const prefix of ['', '>>vie<< ']) {
    try {const [r]=await model(prefix+source); console.log('SAMPLE '+JSON.stringify({id,prefix,source,reference,raw:r.translation_text}));}catch(e){console.log('ERROR',String(e));}
  }
 }
 await model.dispose();
}catch(e){console.log('FAIL',id,String(e))}
}

const model=await pipeline('translation','Xenova/m2m100_418M',{dtype:'q8',device:'cpu',revision:'9c374f0b7aca709787cea97b047bfbbd1559d177'});
for(const [source,reference] of cases) {
 const [r]=await model(source,{src_lang:'en',tgt_lang:'vi'});
 console.log('SAMPLE '+JSON.stringify({id:'Xenova/m2m100_418M',prefix:'',source,reference,raw:r.translation_text}));
}
await model.dispose();
