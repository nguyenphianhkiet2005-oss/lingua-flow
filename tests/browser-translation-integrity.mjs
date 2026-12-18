// Original SRT fixture; model inference and persistence are real Chromium.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base=process.env.LINGUAFLOW_TEST_URL || 'http://localhost:3000';
const browser=await chromium.launch({headless:true});
const cases=[
 ['The telescope uses a mirror.','Kính thiên văn sử dụng một tấm gương.'],
 ['The train leaves at 7:15, not 7:50.','Tàu khởi hành lúc 7:15, không phải 7:50.'],
 ['The river bank was flooded after heavy rain.','Bờ sông bị ngập sau trận mưa lớn.','river bank'],
 ['We saw the bright star through a small optical instrument.','Chúng tôi nhìn thấy ngôi sao sáng qua một dụng cụ quang học nhỏ.','optical instrument'],
 ['The file was not encrypted before it was sent.','Tệp không được mã hóa trước khi được gửi.','encrypt'],
 ['The battery contains no mercury.','Pin không chứa thủy ngân.','mercury'],
 ['The pressure dropped from 120 to 95 kilopascals.','Áp suất giảm từ 120 xuống 95 kilopascal.','kilopascal'],
 ['The sensor measured 3.75 volts, not 37.5 volts.','Cảm biến đo được 3,75 vôn, không phải 37,5 vôn.','số thập phân'],
 ['Do not open the door until the train stops.','Đừng mở cửa cho đến khi tàu dừng.'],
 ['The bank approved her loan yesterday.','Ngân hàng đã chấp thuận khoản vay của cô ấy hôm qua.'],
];
try {
 const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'reduce'});
 let dialogs=0, externalPosts=0;
 page.on('dialog',async d=>{dialogs++;await d.accept()});
 page.on('request',r=>{if(r.method()==='POST'&&!r.url().startsWith(base))externalPosts++});
 await page.goto(base+'/learn');
 await page.getByLabel('Ngôn ngữ học',{exact:true}).selectOption('English');
 await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
 const ts=n=>'00:00:'+String(n).padStart(2,'0')+',000';
 const srt=cases.map(([text],i)=>i+1+'\n'+ts(i*3)+' --> '+ts(i*3+3)+'\n'+text).join('\n\n');
 await page.locator('input[type=file][accept=".srt,.vtt,text/vtt,application/x-subrip"]').first().setInputFiles({name:'integrity.srt',mimeType:'application/x-subrip',buffer:Buffer.from(srt)});
 await page.waitForURL('**/learn/lesson-*');
 const url=page.url(),batch=page.getByRole('region',{name:'Dịch toàn bộ phụ đề'}),rows=page.locator('button.transcript-item');
 const start=batch.getByRole('button',{name:'Dịch các đoạn còn lại',exact:true});
 await start.focus();await start.press('Enter');
 await batch.getByText('4/10 đoạn có bản dịch · 6 cần chỉnh · 0 chưa dịch',{exact:true}).waitFor({timeout:180000});
 for(let i=0;i<cases.length;i++){
   const [source,reference,warning]=cases[i],row=rows.nth(i);
   const shown=await row.locator('.transcript-translation').count()?await row.locator('.transcript-translation').evaluate(e=>e.firstChild.textContent.trim()):null;
   console.log('INTEGRITY_BROWSER '+JSON.stringify({source,reference,shown,warning:warning?await row.innerText():null}));
   if(warning){assert.equal(shown,null);assert((await row.innerText()).includes(warning));}
   else if(i<2)assert.equal(shown,reference);
   else if(i===8)assert.match(shown,/Đừng mở cửa.*tàu dừng/i);
   else assert.match(shown,/Ngân hàng.*vay.*hôm qua/i);
 }
 const editor=page.getByRole('region',{name:'Lưu bản dịch để ôn tập'});
 const tutor=page.getByRole('region',{name:'Học từng câu'});
 await rows.nth(2).click();
 await tutor.getByRole('button',{name:'Dịch',exact:true}).click();
 await tutor.getByRole('alert').filter({hasText:'river bank'}).waitFor({timeout:45000});
 assert.equal(dialogs,1);
 const answer=editor.getByRole('textbox',{name:'Bản dịch bạn muốn lưu'});
 assert.equal(await answer.inputValue(),'');
 await answer.fill(cases[2][1]);
 await editor.getByRole('button',{name:'Lưu bản dịch',exact:true}).click();
 await rows.nth(2).getByText(cases[2][1],{exact:false}).waitFor();
 // The existing optional model actually preserves encryption and the pressure
 // unit on these samples. Accept its download explicitly and save its answer.
 for(const i of [4,6]){
   await rows.nth(i).click();
   // The comparison wrapper is a labelled div, use its button directly.
   await editor.getByRole('button',{name:'Thử bản dịch M2M100'}).click();
   const accept=editor.getByRole('button',{name:'Dùng bản dịch M2M100'});
   await accept.waitFor({timeout:240000});
   await accept.click();
   const translated=await answer.inputValue();
   console.log('INTEGRITY_ALTERNATE '+JSON.stringify({source:cases[i][0],reference:cases[i][1],actual:translated}));
   assert.match(translated,i===4?/không được mã hóa/i:/120.*95.*kilopascal/i);
   await editor.getByRole('button',{name:'Lưu bản dịch',exact:true}).click();
   await rows.nth(i).getByText(translated,{exact:false}).waitFor();
   await rows.nth(i).getByText('Gợi ý mô hình · chưa xác minh',{exact:true}).waitFor();
 }
 assert.equal(dialogs,2);
 await page.reload();
 await rows.nth(2).getByText(cases[2][1],{exact:false}).waitFor();
 await rows.nth(2).getByText('Bản dịch bạn nhập · chưa xác minh',{exact:true}).waitFor();
 await page.getByText('Ngôn ngữ và phụ đề',{exact:true}).click();
 await page.getByLabel('Translation language').selectOption('French');
 assert.equal(await rows.locator('.transcript-translation').count(),0);
 await page.getByLabel('Translation language').selectOption('Vietnamese');
 await rows.nth(2).getByText(cases[2][1],{exact:false}).waitFor();
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 // Inject a legacy model record (the previously observed output); preserve it
 // as editable data but exclude it from review until the owner corrects it.
 await page.evaluate(([source,translation])=>{
   const key='linguaflow:saved-sentences',current=JSON.parse(localStorage.getItem(key)||'[]');
   current.push({id:'legacy-translation',sourceText:source,translation,translationOrigin:'local-model',source:'Test fixture',language:'English',targetLanguage:'Vietnamese',savedAt:new Date().toISOString()});
   localStorage.setItem(key,JSON.stringify(current));
   localStorage.setItem(key+':pending','1');
 },[cases[5][0],'Pin không chứa nguyên liệu.']);
 await page.goto(base+'/review');
 await page.getByText(/Câu có bản dịch mô hình cần kiểm tra thuật ngữ/).waitFor();
 await page.waitForFunction(()=>localStorage.getItem('linguaflow:saved-sentences:pending')===null);
 await page.goto(base+'/vocabulary');
 const legacy=page.locator('article').filter({hasText:cases[5][0]});
 await legacy.getByText(/Chưa nhận ra nghĩa.*mercury/).waitFor();
 await legacy.getByText('Chỉnh bản dịch',{exact:true}).click();
 await legacy.getByLabel('Bản dịch của câu '+cases[5][0]).fill(cases[5][1]);
 await legacy.getByRole('button',{name:'Lưu chỉnh sửa'}).click();
 await legacy.locator('small').filter({hasText:cases[5][1]}).waitFor();
 assert.equal(await legacy.getByText(/tạm không đưa vào ôn tập/).count(),0);
 await page.goto(base+'/review');
 await page.getByText(/Câu có bản dịch mô hình cần kiểm tra thuật ngữ/).waitFor({state:'hidden'});
 await page.setViewportSize({width:1280,height:900});await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
 await page.goto(url);await rows.nth(2).getByText(cases[2][1],{exact:false}).waitFor();
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.equal(externalPosts,0);
 console.log('Verified real inference, targeted refusal, direct tutor error, manual recovery, persisted answer, old model draft notebook/review warning, pair isolation, keyboard, responsive and no external POST.');
}finally{await browser.close()}
