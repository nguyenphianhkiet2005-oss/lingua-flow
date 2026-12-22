// Actual local CPU baseline and candidate selection, same raw outputs, independent
// references recorded before runtime. In-scope fresh compositions are not blind holdouts.
import { pipeline } from '@huggingface/transformers';
import { sentenceRuleSuggestion } from '../src/lib/ai/sentence-translation-choice.ts';
import { correctKnownTranslation, modelSemanticWarning, preservesSubtitleFacts } from '../src/lib/ai/local-translation.ts';
import { execFileSync } from 'node:child_process';
import { mkdtempSync,writeFileSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const dir=mkdtempSync(join(tmpdir(),'linguaflow-baseline-'));
const previous=join(dir,'structured-translation.ts');
writeFileSync(previous,execFileSync('git',['show','bbb0da8b1272a4fbbfb489187c21b0fb99f96199:src/lib/ai/structured-translation.ts']));
const {translateStructuredSentence:previousRule}=await import(pathToFileURL(previous).href);
const cases=[
  [
    "regression-negation",
    "The alarm must not sound while the chamber is empty.",
    "Còi báo động không được kêu khi buồng đang trống."
  ],
  [
    "regression-clock",
    "The technician arrived at 4:35 p.m., not 4:55 p.m.",
    "Kỹ thuật viên đã đến lúc 16:35, không phải 16:55."
  ],
  [
    "regression-measure",
    "The filter traps particles larger than 1.4 micrometers.",
    "Bộ lọc giữ lại các hạt lớn hơn 1,4 micromet."
  ],
  [
    "regression-technical",
    "The DNS resolver caches the response until the record expires.",
    "Trình phân giải DNS lưu phản hồi vào bộ nhớ đệm cho đến khi bản ghi hết hạn."
  ],
  [
    "fresh-negation",
    "The warning buzzer should not sound while the door is open.",
    "Còi cảnh báo không nên kêu khi cửa đang mở."
  ],
  [
    "fresh-clock",
    "The technician arrived at 12:08 a.m., not 12:48 p.m.",
    "Kỹ thuật viên đã đến lúc 00:08, không phải 12:48."
  ],
  [
    "fresh-measure",
    "The sensor does not detect particles smaller than 0.45 micrometers in the liquid.",
    "Cảm biến không phát hiện các hạt nhỏ hơn 0,45 micromet trong chất lỏng."
  ],
  [
    "fresh-technical",
    "The DNS resolver cached the answer until the entry expired.",
    "Trình phân giải DNS đã lưu câu trả lời vào bộ nhớ đệm cho đến khi mục nhập hết hạn."
  ],
  [
    "fresh-composition",
    "The filter must not trap particles smaller than 2.3 micrometers.",
    "Bộ lọc không được giữ lại các hạt nhỏ hơn 2,3 micromet."
  ],
  [
    "fresh-composition",
    "The alarm sounded when the door was open.",
    "Còi báo động đã kêu khi cửa đang mở."
  ],
  [
    "fresh-composition",
    "The DNS resolver does not cache the response until the record expires.",
    "Trình phân giải DNS không lưu phản hồi vào bộ nhớ đệm cho đến khi bản ghi hết hạn."
  ],
  [
    "fresh-clock",
    "The pump started at 7:22 a.m., not 7:22 p.m.",
    "Máy bơm đã khởi động lúc 7:22 sáng, không phải 19:22."
  ],
  [
    "old-regression",
    "The train leaves at 7:15, not 7:50.",
    "Tàu khởi hành lúc 7:15, không phải 7:50."
  ],
  [
    "old-regression",
    "The sample contains 2.75 grams of sand.",
    "Mẫu chứa 2,75 gam cát."
  ],
  [
    "outside-grammar",
    "The door must not open unless the sensor detects smoke.",
    "Cửa không được mở trừ khi cảm biến phát hiện khói."
  ],
  [
    "outside-grammar",
    "The filter traps particles larger than 1.4 micrometers and releases them later.",
    "Bộ lọc giữ lại các hạt lớn hơn 1,4 micromet và giải phóng chúng sau đó."
  ],
  [
    "outside-grammar",
    "The DNS resolver may cache the response for ten minutes.",
    "Trình phân giải DNS có thể lưu phản hồi vào bộ nhớ đệm trong mười phút."
  ]
];
try{
 for(const [id,options] of [['OptimaMT/en-vi',{}],['Xenova/m2m100_418M',{src_lang:'en',tgt_lang:'vi'}]]){
  const model=await pipeline('translation',id,{dtype:'q8',device:'cpu'});
  try{for(const [category,source,reference] of cases){
   const [{translation_text:raw}]=await model(source,options);
   const corrected=correctKnownTranslation(source,raw),facts=preservesSubtitleFacts(source,corrected),warning=modelSemanticWarning(source,corrected);
   const old=previousRule(source,'English','Vietnamese');
   const next=sentenceRuleSuggestion(source,'English','Vietnamese');
   const modelShown=facts&&!warning?corrected:null;
   const before=old&&preservesSubtitleFacts(source,old.translation)?old.translation:modelShown;
   const after=next?.translation??modelShown;
   console.log('BOUNDED_RELATION '+JSON.stringify({category,id,source,reference,raw,corrected,facts,warning:warning??null,before,after,beforeKind:old?'rule':modelShown?'model':'blocked',afterKind:next?.kind??(modelShown?'model':'blocked')}));
  }}finally{await model.dispose()}
 }
}finally{rmSync(dir,{recursive:true,force:true})}
