// Generated original speech, actual Chromium media playback; YouTube API events are a separate fixture.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const base=process.env.LINGUAFLOW_TEST_URL||'http://localhost:3000';
const browser=await chromium.launch({headless:true});
const dir=mkdtempSync(join(tmpdir(),'linguaflow-listen-'));
const lines=['The telescope uses a mirror.','The server does not store passwords.'];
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
 await page.goto(base+'/learn');
 await page.getByLabel('Ngôn ngữ học',{exact:true}).selectOption('English');
 await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
 await page.locator('input[type=file][accept^="video/"]').first().setInputFiles({name:'dictation.wav',mimeType:'audio/wav',buffer:wav});
 await page.waitForURL('**/learn/lesson-*');
 const media=page.locator('video.imported-video');
 await media.waitFor();
 await page.waitForFunction(()=>document.querySelector('video')?.readyState>=1);
 await page.locator('input[type=file][accept=".srt,.vtt,text/vtt,application/x-subrip"]').first().setInputFiles({name:'dictation.srt',mimeType:'application/x-subrip',buffer:Buffer.from(subtitle)});
 await page.locator('button.transcript-item').first().waitFor();
 const listen=page.getByRole('button',{name:'Luyện nghe',exact:true});
 await listen.focus(); assert(await listen.evaluate(el=>el===document.activeElement)); await listen.press('Enter');
 const panel=page.getByRole('region',{name:'Luyện nghe chép chính tả'});
 await panel.waitFor();
 assert.equal(await page.locator('.transcript-panel').count(),0);
 assert.equal(await page.locator('.study-caption').count(),0);
 assert.equal(await panel.getByText(lines[0],{exact:true}).count(),0);
 const answer=panel.getByRole('textbox',{name:'Nhập lời thoại bạn nghe được'});
 const check=panel.getByRole('button',{name:'Kiểm tra chính tả'});
 await answer.fill('the telescope uses a mirror');
 assert(await check.isDisabled());
 await panel.getByRole('button',{name:'Phát đoạn nghe',exact:true}).click();
 await panel.getByText('Trình phát đã đi hết đoạn.',{exact:false}).waitFor({timeout:20000});
 const playback=await media.evaluate(v=>({paused:v.paused,time:v.currentTime}));
 assert(playback.paused && playback.time>=firstEnd/1000-0.1 && playback.time<=firstEnd/1000+0.8,JSON.stringify(playback));
 await check.click();
 await panel.getByText('Khớp lời thoại!',{exact:true}).waitFor();
 await panel.getByRole('button',{name:'Đoạn sau'}).click();
 await panel.getByRole('button',{name:'Phát đoạn nghe',exact:true}).click();
 await panel.getByText('Trình phát đã đi hết đoạn.',{exact:false}).waitFor({timeout:20000});
 await answer.fill('The server does store passwords.');
 await check.click();
 await panel.getByText('Chưa khớp lời thoại.',{exact:true}).waitFor();
 await panel.getByText(lines[1],{exact:true}).waitFor();
 await panel.getByRole('button',{name:'Luyện lại đoạn này'}).click();
 await panel.getByRole('button',{name:'Xem đáp án, không ghi điểm'}).click();
 assert(await check.isDisabled());
 await page.getByRole('button',{name:'Học câu',exact:true}).click();
 await page.locator('button.transcript-item').first().waitFor();
 await page.reload();
 await page.locator('button.transcript-item').first().waitFor();
 await listen.click();
 await panel.getByText('Số lần kiểm tra đã lưu trên thiết bị', {exact:false}).filter({hasText:': 2.'}).waitFor();
 const attempts=await page.evaluate(()=>JSON.parse(localStorage.getItem('linguaflow:practice-results')||'[]').filter(item=>item.activity==='listening-dictation'));
 assert.equal(attempts.length,2); assert(attempts.some(x=>x.isCorrect&&x.sentence===lines[0])); assert(attempts.some(x=>!x.isCorrect&&x.sentence===lines[1]));
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.setViewportSize({width:1280,height:900}); await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
 await panel.getByRole('button',{name:'Phát đoạn nghe',exact:true}).click();
 await panel.getByText('Đang phát đoạn nghe…',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Học câu',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('video')?.paused);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 console.log('Verified actual generated-speech WAV playback, bounded pause, hidden reference, answer comparison, wrong negation, reveal without score, persistence, cancel on exit, keyboard and 390/1280.');
 await page.close();
 // A subtitle-only lesson cannot be scored as listening.
 const textPage=await browser.newPage({viewport:{width:390,height:844}});
 await textPage.goto(base+'/learn');
 await textPage.locator('input[type=file][accept=".srt,.vtt,text/vtt,application/x-subrip"]').first().setInputFiles({name:'text.srt',mimeType:'application/x-subrip',buffer:Buffer.from(subtitle)});
 await textPage.waitForURL('**/learn/lesson-*');
 await textPage.getByRole('button',{name:'Luyện nghe',exact:true}).click();
 await textPage.getByText('Bài chỉ có văn bản, chưa có video hoặc âm thanh để luyện nghe.',{exact:false}).waitFor();
 assert(await textPage.getByRole('button',{name:'Phát đoạn nghe',exact:true}).isDisabled());
 assert(await textPage.getByRole('button',{name:'Kiểm tra chính tả'}).isDisabled());
 await textPage.close();
 // Controlled IFrame API callbacks; no actual YouTube video, caption API, or provider credits.
 const yt=await browser.newPage({viewport:{width:1280,height:900}});
 await yt.addInitScript(()=>{
  if(window.top!==window)return;
  window.fixture=[];
  window.YT={Player:class{
   constructor(iframe,{events}){this.events=events;this.time=0;this.pauses=0;window.fixture.push(this);}
   ready(){this.events.onReady({target:this});}
   seekTo(t){this.time=t;}
   getCurrentTime(){return this.time;}
   playVideo(){this.events.onStateChange({target:this,data:1});}
   pauseVideo(){this.pauses++;this.events.onStateChange({target:this,data:2});}
   destroy(){}
  }};
 });
 await yt.route('https://www.youtube.com/embed/**',route=>route.fulfill({status:200,contentType:'text/html',body:'<title>Player fixture</title>'}));
 await yt.route('**/api/video-lesson?*',route=>route.fulfill({status:404,json:{code:route.request().method()==='GET'?'no_captions':'audio_disabled'}}));
 await yt.goto(base+'/learn');
 await yt.getByRole('textbox',{name:'YouTube video URL'}).fill('https://youtu.be/WlOslEy3ztg');
 await yt.getByRole('button',{name:'Bắt đầu học',exact:true}).click();
 await yt.getByLabel('Gắn phụ đề cho video này').setInputFiles({name:'dictation.srt',mimeType:'application/x-subrip',buffer:Buffer.from(subtitle)});
 await yt.waitForURL('**/learn/lesson-*');
 await yt.getByRole('button',{name:'Luyện nghe',exact:true}).click();
 const yp=yt.getByRole('region',{name:'Luyện nghe chép chính tả'});
 const play=yp.getByRole('button',{name:'Phát đoạn nghe',exact:true});
 assert(await play.isDisabled());
 await yt.waitForFunction(()=>window.fixture.length===1);
 await yt.evaluate(()=>window.fixture[0].ready());
 await play.click();
 await yp.getByText('Đang phát đoạn nghe…',{exact:true}).waitFor();
 await yt.evaluate(end=>window.fixture[0].time=end,firstEnd/1000);
 await yp.getByText('Trình phát đã đi hết đoạn.',{exact:false}).waitFor();
 assert.equal(await yt.evaluate(()=>window.fixture[0].pauses),1);
 console.log('YouTube IFrame fixture: loading guard, seek/play, pause at cue end. Not live playback.');
} finally {await browser.close(); rmSync(dir,{recursive:true,force:true});}
