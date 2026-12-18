// Local public ONNX inference; evaluate isolated terms, actual phrases and full-sentence regression.
import { pipeline } from '@huggingface/transformers';
import { correctKnownTranslation,preservesSubtitleFacts } from '../src/lib/ai/local-translation.ts';
import { lookupStudyGlossary } from '../src/app/lib/studyGlossary.ts';
import { usableWordSuggestion } from '../src/app/lib/savedVocabulary.ts';
const cases=[
 ['blocks','chặn','term'],['firewall','tường lửa','term'],['network','mạng','term'],['network traffic','lưu lượng mạng','phrase'],['unauthorized network traffic','lưu lượng mạng trái phép','phrase'],['bank','ngân hàng / bờ (ngữ cảnh)','term'],['river bank','bờ sông','phrase'],['mirror','gương','term'],['not authorized','không được phép','phrase'],['The telescope uses a mirror.','Kính thiên văn sử dụng một tấm gương.','sentence'],['The train leaves at 7:15, not 7:50.','Tàu khởi hành lúc 7:15, không phải 7:50.','sentence'],['The package weighs 2.5 kilograms, not 25.','Kiện hàng nặng 2,5 kg, không phải 25 kg.','sentence'],['The firewall blocks unauthorized network traffic.','Tường lửa chặn lưu lượng mạng trái phép.','sentence'],['The server does not accept connections from outside the network.','Máy chủ không chấp nhận kết nối từ bên ngoài mạng.','sentence'],
];
const model=await pipeline('translation','OptimaMT/en-vi',{dtype:'q8',device:'cpu'});
for(const [source,reference,kind] of cases) {
 const [r]=await model(source);
 const raw=r.translation_text.trim();
 const displayed=correctKnownTranslation(source,raw);
 const context = /network|firewall|authorized/.test(source) ? 'The firewall blocks unauthorized network traffic.' : source === 'mirror' ? 'The telescope uses a mirror.' : source === 'bank' || source === 'river bank' ? 'We sat by the river bank.' : source;
 console.log('WORDBENCH '+JSON.stringify({source,reference,kind,raw,displayed,passesFactCheck:preservesSubtitleFacts(source,displayed),usable:kind==='sentence'||usableWordSuggestion(displayed),glossary:kind==='sentence'?undefined:lookupStudyGlossary(source,context,'English','Vietnamese')?.meaning}));
}
await model.dispose();
