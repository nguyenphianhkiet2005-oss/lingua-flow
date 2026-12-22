// Actual CPU inference. References independently written before execution;
// compare full context to fragment; no model selection or hardcoded output.
import assert from 'node:assert/strict';
import { pipeline } from '@huggingface/transformers';
import { buildStudySentenceContext } from '../src/lib/media/subtitles.ts';
import { correctKnownTranslation, preservesSubtitleFacts, modelSemanticWarning } from '../src/lib/ai/local-translation.ts';
import { sentenceRuleSuggestion } from '../src/lib/ai/sentence-translation-choice.ts';
const cases=[
 ['publisher',['OSIRIS- REx has two spectrometers onboard. One is the visible and near','infrared spectrometer OVIRS and the other is the farther infrared','spectrometer OTES.'],'Một máy là máy quang phổ vùng khả kiến và hồng ngoại gần OVIRS, còn máy kia là máy quang phổ hồng ngoại xa hơn OTES.','hồng ngoại OVIRS, còn máy kia là máy quang phổ vùng hồng ngoại xa hơn'],
 ['new-negation',['The experiment is complete. The cooling valve','must not open before the pressure','drops below 12 kilopascals. A light turns green.'],'Van làm mát không được mở trước khi áp suất giảm xuống dưới 12 kilopascal.','không được mở trước khi áp suất'],
 ['new-clock',['The schedule changed. The pump starts','at 7:15 p.m., not 7:50 p.m.,','during testing. The tank is empty.'],'Máy bơm khởi động lúc 19:15, không phải 19:50, trong quá trình thử nghiệm.','lúc 19:15, không phải 19:50,'],
 ['new-measure',['The device is ready. The sensor detects','particles smaller than 0.6 micrometers','in the liquid. The liquid is clear.'],'Cảm biến phát hiện các hạt nhỏ hơn 0,6 micromet trong chất lỏng.','các hạt nhỏ hơn 0,6 micromet'],
 ['new-technical',['The lab is ready. The microscope','does not measure wavelengths','below 0.8 micrometers. The test begins.'],'Kính hiển vi không đo các bước sóng dưới 0,8 micromet.','không đo các bước sóng'],
 ['regression',['The train leaves at 7:15,','not 7:50.'],'Tàu khởi hành lúc 7:15, không phải 7:50.','không phải 7:50.'],
 ['regression',['The sample contains','2.75 grams','of sand.'],'Mẫu chứa 2,75 gam cát.','2,75 gam'],
];
for(const [id,options] of [['OptimaMT/en-vi',{}],['Xenova/m2m100_418M',{src_lang:'en',tgt_lang:'vi'}]]){
 const model=await pipeline('translation',id,{dtype:'q8',device:'cpu'});
 try{for(const [category,parts,reference,fragmentReference] of cases){
  const cues=parts.map((text,i)=>({id:'c'+i,cueIndex:i,startMs:i*2000,endMs:(i+1)*2000,text,normalizedText:text}));
  const context=buildStudySentenceContext(cues,cues[1].id);assert(context,category);
  for(const [variant,source,ref] of [['fragment',parts[1],fragmentReference],['context',context.text,reference]]){
   const [{translation_text:raw}]=await model(source,options);
   const corrected=correctKnownTranslation(source,raw),facts=preservesSubtitleFacts(source,corrected),warning=modelSemanticWarning(source,corrected);
   const rule=sentenceRuleSuggestion(source,'English','Vietnamese');
   console.log('MIXED_MODEL '+JSON.stringify({category,id,variant,source,reference:ref,raw,corrected,facts,warning:warning??null,shown:rule?.translation??(facts&&!warning?corrected:null),studyOnly:context.studyOnly??false}));
  }
 }}finally{await model.dispose()}
}
