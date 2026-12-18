import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.LINGUAFLOW_TEST_URL||'http://localhost:3000';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'reduce'});
 let dialogs=0;page.on('dialog',async d=>{dialogs++;await d.dismiss();});
 let external=0;page.on('request',r=>{if(r.url().includes('huggingface.co')||r.method()==='POST'&&!r.url().startsWith(base))external++;});
 await page.goto(base+'/learn');
 await page.getByLabel('Ngôn ngữ học',{exact:true}).selectOption('English');
 await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
 const entries=[[0,2,'The network administrator found a TCP service.'],[2,4,'The port is closed.'],[20,22,'The ship entered the harbor.'],[22,24,'The port is closed.'],[40,42,'The port is closed.'],[46,48,'The billing invoice was issued.'],[48,50,'The charge is zero.'],[54,56,'The proton has a positive electric charge.'],[56,58,'The charge is zero.']];
 const ts=n=>'00:00:'+String(n).padStart(2,'0')+',000';
 const srt=entries.map(([a,b,t],i)=>i+1+'\n'+ts(a)+' --> '+ts(b)+'\n'+t).join('\n\n');
 await page.locator('input[type=file][accept=".srt,.vtt,text/vtt,application/x-subrip"]').first().setInputFiles({name:'context.srt',mimeType:'application/x-subrip',buffer:Buffer.from(srt)});
 await page.waitForURL('**/learn/lesson-*');
 const rows=page.locator('button.transcript-item'),editor=page.getByRole('region',{name:'Lưu bản dịch để ôn tập'});
 const tutor=page.getByRole('region',{name:'Học từng câu'});
 const translate=tutor.getByRole('button',{name:'Dịch',exact:true});
 const input=editor.getByRole('textbox',{name:'Bản dịch bạn muốn lưu'});
 const use=editor.getByRole('button',{name:'Dùng bản dịch ngữ cảnh'});
 const refs=[[1,'Cổng đang đóng.','Cổng mạng đang đóng.'],[3,'Cảng đang đóng cửa.','Cảng đang đóng cửa.']];
 for(const [index,suggestion,answer] of refs){
  await rows.nth(index).getByText(suggestion,{exact:false}).waitFor();
  await rows.nth(index).click();
  await translate.focus();await translate.press('Enter');
  assert.equal(await tutor.locator('.tutor-translation').innerText(),suggestion);
  await tutor.locator('.ai-tutor-result').getByText(/Dựa vào đoạn liền kề/).waitFor();
  assert.equal(await input.inputValue(),suggestion);
  await input.fill(answer);
  await editor.getByRole('button',{name:'Lưu bản dịch',exact:true}).click();
  await rows.nth(index).getByText(answer,{exact:false}).waitFor();
 }
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('linguaflow:saved-sentences')||'[]'));
 const records=saved.filter(x=>x.sourceText==='The port is closed.');
 assert.equal(records.length,2);assert.notEqual(records[0].sourceCueId,records[1].sourceCueId);
 await page.reload();await rows.nth(1).click();assert.equal(await input.inputValue(),refs[0][2]);
 await translate.click();assert.equal(await tutor.locator('.tutor-translation').innerText(),refs[0][2]);
 await rows.nth(3).click();assert.equal(await input.inputValue(),refs[1][2]);
 await translate.click();assert.equal(await tutor.locator('.tutor-translation').innerText(),refs[1][2]);
 await rows.nth(4).click();assert.equal(await use.count(),0);assert.equal(await input.inputValue(),'');
 const prompt=page.waitForEvent('dialog');
 await Promise.all([prompt,translate.click()]);
 await page.waitForFunction(()=>[...document.querySelectorAll('.ai-action-grid button')].some(b=>b.textContent.trim()==='Dịch'&&!b.disabled));
 assert.equal(dialogs,1);assert.equal(await tutor.locator('.tutor-translation').count(),0);
 for(const [index,reference] of [[6,'Phí bằng không.'],[8,'Điện tích bằng không.']]){
   await rows.nth(index).click();
   await translate.click();
   const actual=await tutor.locator('.tutor-translation').innerText();
   assert.equal(actual,reference);
   await rows.nth(index).getByText(reference,{exact:false}).waitFor();
   console.log('UNIFIED_CONTEXT '+JSON.stringify({source:entries[index][2],reference,actual}));
 }
 assert.equal(dialogs,1);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.setViewportSize({width:1280,height:900});await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.equal(external,0);
 console.log('Verified contextual captions, keyboard suggestion, independently saved repeated text, reload, distant-context abstention, responsive layout, no model transfer.');
}finally{await browser.close();}
