// New original generated speech + real Chromium media playback; subtitle timestamps are authored, not ASR.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const base=process.env.LINGUAFLOW_TEST_URL||'http://localhost:3000';
const browser=await chromium.launch({headless:true});
const dir=mkdtempSync(join(tmpdir(),'linguaflow-listen-'));
const lines=['The pump stopped at 11:40 p.m.','The clinic opens at 8:35 a.m. and closes at 6:20 p.m.'];
const references=['Bơm dừng lại lúc 23:40.','Phòng khám mở cửa lúc 8:35 sáng và đóng cửa lúc 18:20.'];
function speech(text,index) {
 const file=join(dir,index+'.wav');
 execFileSync('espeak',['-s','150','-w',file,text]);
 const wav=readFileSync(file);
 assert.equal(wav.readUInt16LE(22),1);
 assert.equal(wav.readUInt32LE(24),22050);
 assert.equal(wav.readUInt16LE(34),16);
 let offset=12;
 while(wav.toString('ascii',offset,offset+4)!=='data') offset+=8+wav.readUInt32LE(offset+4)+(wav.readUInt32LE(offset+4)%2);
 return wav.subarray(offset+8,offset+8+wav.readUInt32LE(offset+4));
}
const parts=lines.map(speech);
const silence=Buffer.alloc(22050); // half a second at mono 16-bit 22.05 kHz
const pcm=Buffer.concat([parts[0],silence,parts[1],silence]);
const header=Buffer.alloc(44);
header.write('RIFF'); header.writeUInt32LE(36+pcm.length,4); header.write('WAVEfmt ',8);
header.writeUInt32LE(16,16); header.writeUInt16LE(1,20); header.writeUInt16LE(1,22);
header.writeUInt32LE(22050,24); header.writeUInt32LE(44100,28); header.writeUInt16LE(2,32); header.writeUInt16LE(16,34);
header.write('data',36); header.writeUInt32LE(pcm.length,40);
const wav=Buffer.concat([header,pcm]);
const firstEnd=Math.round(parts[0].length/44.1);
const secondStart=firstEnd+500;
const secondEnd=secondStart+Math.round(parts[1].length/44.1);
const stamp=ms=>'00:00:'+String(Math.floor(ms/1000)).padStart(2,'0')+','+String(ms%1000).padStart(3,'0');
const subtitle='1\n'+stamp(0)+' --> '+stamp(firstEnd)+'\n'+lines[0]+'\n\n2\n'+stamp(secondStart)+' --> '+stamp(secondEnd)+'\n'+lines[1]+'\n';
try {
 const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'reduce'});
 let externalPosts=0;
 page.on('dialog',d=>d.accept());
 page.on('request',r=>{if(r.method()==='POST'&&!r.url().startsWith(base))externalPosts++});
 await page.goto(base+'/learn');
 await page.getByLabel('Ngôn ngữ học',{exact:true}).selectOption('English');
 await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
 await page.locator('input[type=file][accept^="video/"]').first().setInputFiles({name:'fact-audit.wav',mimeType:'audio/wav',buffer:wav});
 await page.waitForURL('**/learn/lesson-*');
 const media=page.locator('video.imported-video');
 await media.waitFor();
 await page.waitForFunction(()=>document.querySelector('video')?.readyState>=1);
 await page.locator('input[type=file][accept=".srt,.vtt,text/vtt,application/x-subrip"]').first().setInputFiles({name:'fact-audit.srt',mimeType:'application/x-subrip',buffer:Buffer.from(subtitle)});
 const rows=page.locator('button.transcript-item');
 const batch=page.getByRole('region',{name:'Dịch toàn bộ phụ đề'});
 await batch.getByRole('button',{name:'Dịch toàn bộ',exact:true}).click();
 await batch.getByText('0/2 đoạn có bản dịch · 2 cần chỉnh · 0 chưa dịch',{exact:true}).waitFor({timeout:180000});
 for(let i=0;i<2;i++){
   assert.equal(await rows.nth(i).locator('.transcript-translation').count(),0);
   const warning=await rows.nth(i).innerText();
   assert.match(warning,i===0?/đổi giờ/:/opening/);
   console.log('AUDIT_CLIP_BLOCK '+JSON.stringify({source:lines[i],reference:references[i],shown:null,warning}));
 }
 const tutor=page.getByRole('region',{name:'Học từng câu'});
 const editor=page.getByRole('region',{name:'Lưu bản dịch để ôn tập'});
 await rows.nth(0).click();
 await tutor.getByRole('button',{name:'Dịch',exact:true}).click();
 await tutor.getByRole('alert').filter({hasText:'đổi giờ'}).waitFor({timeout:45000});
 await editor.getByRole('button',{name:'Thử bản dịch M2M100'}).click();
 const accept=editor.getByRole('button',{name:'Dùng bản dịch M2M100'});
 await accept.waitFor({timeout:240000});await accept.click();
 const answer=editor.getByRole('textbox',{name:'Bản dịch bạn muốn lưu'});
 const actual=await answer.inputValue();
 console.log('AUDIT_CLIP_ALTERNATE '+JSON.stringify({source:lines[0],reference:references[0],actual}));
 assert.equal(actual,references[0]);
 await editor.getByRole('button',{name:'Lưu bản dịch',exact:true}).click();
 await rows.nth(0).getByText(actual,{exact:false}).waitFor();
 await page.getByRole('button',{name:'Luyện nghe',exact:true}).click();
 const panel=page.getByRole('region',{name:'Luyện nghe chép chính tả'});
 await panel.getByRole('button',{name:'Phát đoạn nghe',exact:true}).click();
 await panel.getByText('Trình phát đã đi hết đoạn.',{exact:false}).waitFor({timeout:20000});
 const played=await media.evaluate(v=>({paused:v.paused,time:v.currentTime}));
 assert(played.paused && [firstEnd,secondEnd].some(end=>played.time>=end/1000-.1&&played.time<=end/1000+.8),JSON.stringify(played));
 await page.getByRole('button',{name:'Học câu',exact:true}).click();
 await page.reload();
 await rows.nth(0).getByText(actual,{exact:false}).waitFor();
 await media.waitFor();
 await rows.nth(0).click();
 assert.equal(await answer.inputValue(),actual);
 assert.equal(await rows.nth(1).locator('.transcript-translation').count(),0);
 await rows.nth(1).click();
 await editor.getByRole('button',{name:'Thử bản dịch M2M100'}).click();
 await editor.getByRole('alert').filter({hasText:'số liệu'}).waitFor({timeout:120000});
 assert.equal(await answer.inputValue(),'');
 // Both model drafts failed for the fresh clinic cue. A learner-authored
 // correction is explicitly saved as such, never counted as model success.
 await answer.fill(references[1]);
 const voltage=await answer.inputValue();
 await editor.getByRole('button',{name:'Lưu bản dịch',exact:true}).click();
 await rows.nth(1).getByText(voltage,{exact:false}).waitFor();
 await page.reload();
 await rows.nth(1).getByText(voltage,{exact:false}).waitFor();
 await rows.nth(0).getByText(actual,{exact:false}).waitFor();
 console.log('AUDIT_CLIP_MANUAL '+JSON.stringify({source:lines[1],reference:references[1],actual:voltage,modelShown:null}));
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.setViewportSize({width:1280,height:900});await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.equal(externalPosts,0);
 console.log('Actual local model inference, no false bilingual cue, opt-in alternate save, real bounded playback and reload verified.');
}finally{await browser.close();rmSync(dir,{recursive:true,force:true});}
