// All source cues are original fixtures; unknown cues must abstain. No model or network is used for structured suggestions.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base=process.env.LINGUAFLOW_TEST_URL||'http://localhost:3000';
const browser=await chromium.launch({headless:true});
const cases=[
 ['The firewall does not block incoming connections.','Tường lửa không chặn các kết nối đến.'],
 ['The router forwards packets to the next hop.','Bộ định tuyến chuyển tiếp các gói tin đến nút kế tiếp.'],
 ["The smoke detector doesn't detect smoke.",'Máy dò khói không phát hiện khói.'],
 ['The parcel weighs 3.75 kilograms, not 37.','Kiện hàng nặng 3,75 kg, không phải 37 kg.'],
 ['The meeting starts at 09:20, not at 09:40.','Cuộc họp bắt đầu lúc 09:20, không phải 09:40.'],
 ['The sample contains 3.25 grams of sugar.','Mẫu chứa 3,25 gam đường.'],
 ['The camera uses a lens.','Máy ảnh sử dụng một thấu kính.'],
 ["The server doesn't store encrypted passwords.",'Máy chủ không lưu trữ mật khẩu đã mã hóa.'],
 ['The sensor detects heat.','Cảm biến phát hiện nhiệt.'],
 ['The bus leaves at 18:35, not 18:45.','Xe buýt khởi hành lúc 18:35, không phải 18:45.'],
 ['The sample contains 7.25 grams of sand.','Mẫu chứa 7,25 gam cát.'],
 ['The firewall sometimes blocks incoming connections.',null],
 ['The telescope uses a mirror?',null],
];
try{
 const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'reduce'});
 let modelRequests=0, dialogs=0, externalPosts=0;
 page.on('dialog',async d=>{dialogs++;await d.dismiss();});
 page.on('request',r=>{if(r.url().includes('huggingface.co'))modelRequests++;if(r.method()==='POST'&&!r.url().startsWith(base))externalPosts++;});
 await page.goto(base+'/learn');
 await page.getByLabel('Ngôn ngữ học',{exact:true}).selectOption('English');
 await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
 const ts=n=>'00:00:'+String(n).padStart(2,'0')+',000';
 const srt=cases.map(([text],i)=>i+1+'\n'+ts(i*3)+' --> '+ts(i*3+3)+'\n'+text).join('\n\n');
 await page.locator('input[type=file][accept=".srt,.vtt,text/vtt,application/x-subrip"]').first().setInputFiles({name:'structured.srt',mimeType:'application/x-subrip',buffer:Buffer.from(srt)});
 await page.waitForURL('**/learn/lesson-*');
 const batch=page.getByRole('region',{name:'Dịch toàn bộ phụ đề'}),items=page.locator('button.transcript-item');
 await batch.getByText('11/13 đoạn có bản dịch · 0 cần chỉnh · 2 chưa dịch',{exact:true}).waitFor();
 for(let i=0;i<cases.length;i++){
   const row=items.nth(i);
   if(cases[i][1]){
      await row.getByText(cases[i][1],{exact:false}).waitFor();
      await row.getByText('Bản dịch theo cấu trúc · chưa xác minh',{exact:true}).waitFor();
   }else assert.equal(await row.locator('.transcript-translation').count(),0);
 }
 const editor=page.getByRole('region',{name:'Lưu bản dịch để ôn tập'});
 const tutor=page.getByRole('region',{name:'Học từng câu'});
 for(let i=0;i<11;i++){
   await items.nth(i).click();
   await tutor.getByRole('button',{name:'Dịch',exact:true}).click();
   const actual=await tutor.locator('.tutor-translation').innerText();
   assert.equal(actual,cases[i][1]);
   console.log('UNIFIED_BROWSER '+JSON.stringify({source:cases[i][0],reference:cases[i][1],actual}));
 }
 assert.equal(dialogs,0);assert.equal(modelRequests,0);
 await items.nth(0).click();
 const useRule=editor.getByRole('button',{name:'Dùng bản dịch cấu trúc'});
 await useRule.focus();assert(await useRule.evaluate(e=>e===document.activeElement));await useRule.press('Enter');
 const input=editor.getByRole('textbox',{name:'Bản dịch bạn muốn lưu'});
 assert.equal(await input.inputValue(),cases[0][1]);
 await editor.getByRole('button',{name:'Lưu bản dịch',exact:true}).click();
 await editor.getByText('Bản dịch theo cấu trúc · chưa xác minh · đã lưu trên thiết bị.',{exact:true}).waitFor();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('linguaflow:saved-sentences')||'[]'));
 assert(saved.some(r=>r.sourceText===cases[0][0]&&r.translationOrigin==='local-rule'));
 await page.reload();await items.nth(0).click();
 assert.equal(await input.inputValue(),cases[0][1]);
 const edited='Tường lửa không ngăn các kết nối đến.';
 await input.fill(edited);
 await editor.getByRole('button',{name:'Lưu bản dịch',exact:true}).click();
 await items.nth(0).getByText(edited,{exact:false}).waitFor();
 await items.nth(0).getByText('Bản dịch bạn nhập · chưa xác minh',{exact:true}).waitFor();
 await items.nth(11).click();assert.equal(await useRule.count(),0);
 await page.getByText('Ngôn ngữ và phụ đề',{exact:true}).click();
 await page.getByLabel('Translation language').selectOption('French');
 assert.equal(await items.locator('.transcript-translation').count(),0);
 await items.nth(0).click();
 await tutor.getByRole('button',{name:'Dịch',exact:true}).click();
 await tutor.locator('.tutor-translation').filter({hasText:'English → French chưa có dịch tự động'}).waitFor();
 assert.equal(modelRequests,0);assert.equal(dialogs,0);
 await page.getByLabel('Translation language').selectOption('Vietnamese');
 await items.nth(0).getByText(edited,{exact:false}).waitFor();
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.setViewportSize({width:1280,height:900});await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await batch.getByRole('button',{name:'Dịch các đoạn còn lại'}).click();
 await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent==='Dịch các đoạn còn lại'&&!b.disabled));
 assert.equal(dialogs,1);assert.equal(modelRequests,0);assert.equal(externalPosts,0);
 console.log('Verified 11 structured compositions and default tutor agreement, two abstentions, no model transfer, rule origin save, reload, learner override, language isolation, keyboard and responsive layout.');
}finally{await browser.close();}
