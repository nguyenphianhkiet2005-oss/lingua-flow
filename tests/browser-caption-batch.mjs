// Synthetic subtitles; all translation suggestions are actual browser ONNX inference.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base=process.env.LINGUAFLOW_TEST_URL||'http://localhost:3000';
const browser=await chromium.launch({headless:true});
const cases=[
 ['The telescope uses a mirror.','Kính thiên văn sử dụng một tấm gương.'],
 ['The train leaves at 7:15, not 7:50.','Tàu khởi hành lúc 7:15, không phải 7:50.'],
 ['The package weighs 2.5 kilograms, not 25.','Kiện hàng nặng 2,5 kg, không phải 25 kg.'],
 ['The firewall blocks unauthorized network traffic.','Tường lửa chặn lưu lượng mạng trái phép.'],
 ['Do not open the door until the train stops.','Đừng mở cửa cho đến khi tàu dừng.'],
 ['The pump operates at 12:05, not 12:50.','Máy bơm hoạt động lúc 12:05, không phải 12:50.'],
 ['The sensor does not detect smoke.','Cảm biến không phát hiện khói.'],
 ['The sample contains 1.5 grams of salt.','Mẫu chứa 1,5 gam muối.'],
 ['The router forwards packets between networks.','Bộ định tuyến chuyển tiếp các gói tin giữa các mạng.'],
 ['The river bank was flooded after heavy rain.','Bờ sông bị ngập sau trận mưa lớn.'],
];
try {
 const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'reduce'});
 let decline=true, dialogs=0, requests=0, externalPosts=0;
 page.on('dialog',async d=>{dialogs++;if(decline) await d.dismiss();else await d.accept();});
 page.on('request',r=>{if(r.url().includes('huggingface.co'))requests++;if(r.method()==='POST'&&!r.url().startsWith(base))externalPosts++;});
 await page.goto(base+'/learn');
 await page.getByLabel('Ngôn ngữ học',{exact:true}).selectOption('English');
 await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
 const ts=n=>'00:00:'+String(n).padStart(2,'0')+',000';
 const srt=cases.map(([text],i)=>i+1+'\n'+ts(i*3)+' --> '+ts(i*3+3)+'\n'+text).join('\n\n');
 const input=page.locator('input[type=file][accept=".srt,.vtt,text/vtt,application/x-subrip"]').first();
 await input.setInputFiles({name:'batch.srt',mimeType:'application/x-subrip',buffer:Buffer.from(srt)});
 await page.waitForURL('**/learn/lesson-*');
 const batch=page.getByRole('region',{name:'Dịch toàn bộ phụ đề'});
 const items=page.locator('button.transcript-item');
 await batch.getByText('8/10 đoạn có bản dịch · 0 cần chỉnh · 2 chưa dịch',{exact:true}).waitFor();
 const start=batch.getByRole('button',{name:'Dịch các đoạn còn lại',exact:true});
 await start.focus();assert(await start.evaluate(e=>e===document.activeElement));
 await start.press('Enter');await start.waitFor();await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent==='Dịch các đoạn còn lại'&&!b.disabled));
 assert.equal(dialogs,1);assert.equal(requests,0);
 decline=false; await start.click();
 const pause=batch.getByRole('button',{name:'Tạm dừng dịch'});
 await pause.waitFor();await pause.click();
 // The currently running cue may finish; no remaining cues run until resume.
 await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>/^(Dịch toàn bộ|Dịch các đoạn còn lại)$/.test(b.textContent)&&!b.disabled),{},{timeout:180000});
 const pausedCount=await items.locator('.transcript-translation').count();
 assert(pausedCount<cases.length);
 await page.waitForTimeout(350);assert.equal(await items.locator('.transcript-translation').count(),pausedCount);
 await batch.getByRole('button',{name:/^Dịch (toàn bộ|các đoạn còn lại)$/}).click();
 await batch.getByText(/0 chưa dịch$/).waitFor({timeout:180000});
 const actual=[];
 for(let i=0;i<cases.length;i++){
   const suggestion=items.nth(i).locator('.transcript-translation');
   const shown=await suggestion.count()?await suggestion.evaluate(e=>e.firstChild.textContent.trim()):null;
   const blocked=await items.nth(i).locator('.caption-origin').allTextContents();
   actual.push({source:cases[i][0],reference:cases[i][1],shown,blocked:shown?undefined:blocked});
 }
 console.log('BATCH ACTUAL '+JSON.stringify(actual));
 assert.equal(actual[0].shown,cases[0][1]);assert.equal(actual[1].shown,cases[1][1]);assert.equal(actual[2].shown,cases[2][1]);
 assert.equal(actual[3].shown,cases[3][1]);
 // Explicit learner edits of two structured suggestions take precedence.
 const editor=page.getByRole('region',{name:'Lưu bản dịch để ôn tập'});
 cases[2][1]='Kiện hàng nặng 2,5 kg, chứ không phải 25 kg.'; cases[3][1]='Tường lửa ngăn chặn lưu lượng mạng trái phép.';
 for(const i of [2,3]){
   await items.nth(i).click();
   await editor.getByRole('textbox',{name:'Bản dịch bạn muốn lưu'}).fill(cases[i][1]);
   await editor.getByRole('button',{name:'Lưu bản dịch',exact:true}).click();
   await items.nth(i).getByText(cases[i][1],{exact:false}).waitFor();
   await items.nth(i).getByText('Bản dịch bạn nhập · chưa xác minh',{exact:true}).waitFor();
 }
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.reload();
 await items.nth(2).getByText(cases[2][1],{exact:false}).waitFor();
 await items.nth(3).getByText(cases[3][1],{exact:false}).waitFor();
 await items.nth(0).getByText(cases[0][1],{exact:false}).waitFor();
 // The same saved source must not leak into another language pair.
 await page.getByText('Ngôn ngữ và phụ đề',{exact:true}).click();
 await page.getByLabel('Translation language').selectOption('French');
 await batch.getByText(/English → French chưa có mô hình/).waitFor();
 assert.equal(await items.locator('.transcript-translation').count(),0);
 await page.getByLabel('Translation language').selectOption('Vietnamese');
 await items.nth(3).getByText(cases[3][1],{exact:false}).waitFor();
 await page.setViewportSize({width:1280,height:900});await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 // Invalid replacement must not erase the translated lesson.
 await page.locator('input[type=file][accept=".srt,.vtt,text/vtt,application/x-subrip"]').setInputFiles({name:'bad.srt',mimeType:'application/x-subrip',buffer:Buffer.from('no cues')});
 await page.getByRole('alert').filter({hasText:'giữ nguyên bài hiện tại'}).waitFor();
 assert.equal(await items.count(),10);
 assert.equal(externalPosts,0);
 console.log('Verified batch consent, pause/resume, timed cue progress, real inference, correction precedence, reload, pair isolation, invalid replacement, no external POST, responsive 390/1280.');
} finally {await browser.close();}
