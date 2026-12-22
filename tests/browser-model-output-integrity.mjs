// Live NASA publisher captions and media, actual browser-local EN–VI model.
// YouTube is deliberately blocked; no caption/audio/translation fixture.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base=process.env.LINGUAFLOW_TEST_URL||'http://localhost:3000';
const browser=await chromium.launch({headless:true,channel:'chromium'});
try {
 const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'reduce'});
 let externalPosts=0;
 page.on('dialog',d=>d.accept());
 page.on('request',r=>{if(r.method()==='POST'&&!r.url().startsWith(base))externalPosts++});
 await page.route('https://www.youtube.com/**',route=>route.abort());
 await page.goto(base+'/learn');
 await page.getByLabel('Ngôn ngữ học',{exact:true}).selectOption('English');
 await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
 await page.getByRole('textbox',{name:'YouTube video URL'}).fill('https://youtu.be/HOWy7EY4sHs');
 const responsePromise=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/video-lesson'&&r.request().method()==='GET');
 await page.getByRole('button',{name:'Bắt đầu học',exact:true}).click();
 const response=await responsePromise;assert.equal(response.status(),200);
 const {cues,language}=await response.json();assert.equal(language,'en');assert.equal(cues.length,16);
 console.log('BENNU_LIVE_CUES '+JSON.stringify(cues.map(c=>({text:c.normalizedText,start:c.startMs,end:c.endMs}))));
 await page.waitForURL('**/learn/lesson-*');
 await page.getByRole('button',{name:'Phát từ NASA',exact:true}).click();
 const video=page.locator('video.imported-video');
 await video.waitFor();
 await page.waitForFunction(()=>document.querySelector('video.imported-video')?.readyState>=1,null,{timeout:60000});
 await video.evaluate(v=>{v.muted=true});
 const rows=page.locator('button.transcript-item');
 const batch=page.getByRole('region',{name:'Dịch toàn bộ phụ đề'});
 await rows.first().waitFor();
 const translate=batch.getByRole('button',{name:/^Dịch (toàn bộ|các đoạn còn lại)$/});
 if(await translate.count()) {
   await translate.click();
   await batch.getByText(/0 chưa dịch$/).waitFor({timeout:240000});
 }
 for(let i=0;i<cues.length;i++) console.log('BENNU_BATCH '+JSON.stringify({index:i,source:cues[i].normalizedText,visible:await rows.nth(i).innerText(),translation:await rows.nth(i).locator('.transcript-translation,.joined-caption-translation').allTextContents()}));
 await rows.nth(2).click();await video.evaluate(v=>v.pause());
 const context=page.getByRole('region',{name:'Ngữ cảnh câu đầy đủ'});
 console.log('BENNU_CONTEXT '+JSON.stringify({index:2,visible:await context.allTextContents()}));
 const tutor=page.getByRole('region',{name:'Học từng câu'});
 await tutor.getByRole('button',{name:'Dịch',exact:true}).click();
 await page.waitForFunction(()=>!document.querySelector('.ai-tutor-loading'),null,{timeout:180000});
 console.log('BENNU_SELECTED '+JSON.stringify({source:cues[2].normalizedText,output:await tutor.locator('.tutor-translation').allTextContents(),alerts:await tutor.getByRole('alert').allTextContents()}));
 await page.getByRole('button',{name:'Luyện nghe',exact:true}).click();
 const panel=page.getByRole('region',{name:'Luyện nghe chép chính tả'});
 await panel.getByRole('button',{name:'Phát đoạn nghe',exact:true}).click();
 await panel.getByText('Trình phát đã đi hết đoạn.',{exact:false}).waitFor({timeout:45000});
 const replay=await video.evaluate(v=>({time:v.currentTime,paused:v.paused}));
 assert(replay.paused&&replay.time>=cues[2].endMs/1000-.1&&replay.time<=cues[2].endMs/1000+.8,JSON.stringify(replay));
 await page.getByRole('button',{name:'Học câu',exact:true}).click();
 // The live batch previously invented "Comment" for the label OTES.
 const label=rows.nth(8);
 assert.equal(cues[8].normalizedText,"OTES");
 await label.getByText(/Nhãn viết hoa đứng riêng/).waitFor();
 assert.equal(await label.locator('.transcript-translation,.joined-caption-translation').count(),0);
 for(const index of [12,13]){
   const text=await rows.nth(index).locator('.transcript-translation,.joined-caption-translation').allTextContents();
   for(const answer of text) assert.doesNotMatch(answer,/\b(sau đó)(?:\s+\1){3,}|cộng(?:\s+cộng){3,}/iu);
 }
 await label.click();await video.evaluate(v=>v.pause());
 const editor=page.getByRole('region',{name:'Lưu bản dịch để ôn tập'});
 const answer=editor.getByRole('textbox',{name:'Bản dịch bạn muốn lưu'});
 const reference='OTES (máy quang phổ phát xạ nhiệt)';
 await answer.fill(reference);
 await editor.getByRole('button',{name:'Lưu bản dịch',exact:true}).click();
 await editor.getByText(/Bản dịch do bạn nhập · đã lưu/).waitFor();
 await label.getByText(reference,{exact:false}).waitFor();
 const before=await rows.locator('.transcript-translation,.joined-caption-translation').allTextContents();
 await page.reload();await rows.nth(15).waitFor();
 const after=await rows.locator('.transcript-translation,.joined-caption-translation').allTextContents();
 assert.deepEqual(after,before);assert.equal(await rows.count(),16);
 await rows.nth(8).click();
 assert.equal(await answer.inputValue(),reference);
 await rows.nth(9).click();
 assert.notEqual(await answer.inputValue(),reference);
 await page.setViewportSize({width:1280,height:900});await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
 await rows.nth(8).click();assert.equal(await answer.inputValue(),reference);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
 assert.equal(externalPosts,0);
 console.log('BENNU_REPLAY_RELOAD '+JSON.stringify({replay,translatedElements:after.length,externalPosts}));
}finally{await browser.close();}
