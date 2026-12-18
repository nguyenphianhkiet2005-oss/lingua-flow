// Original generated speech fed through Chromium's fake microphone device. Real
// getUserMedia, MediaRecorder, Blob playback and optional local Whisper inference.
// Only the mic source/permission failure are controlled fixtures, not a human voice.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const base=process.env.LINGUAFLOW_TEST_URL||'http://localhost:3000';
const dir=mkdtempSync(join(tmpdir(),'linguaflow-speaking-'));
const reference='The telescope uses a mirror.';
const speechFile=join(dir,'speech.wav');
execFileSync('espeak',['-s','140','-w',speechFile,reference]);
// Use a long trailing silence so a short capture does not loop the utterance.
const original=readFileSync(speechFile);
assert.equal(original.readUInt16LE(22),1);
assert.equal(original.readUInt16LE(34),16);
const rate=original.readUInt32LE(24);
let dataOffset=12;
while(original.toString('ascii',dataOffset,dataOffset+4)!=='data') dataOffset+=8+original.readUInt32LE(dataOffset+4)+(original.readUInt32LE(dataOffset+4)%2);
const speech=original.subarray(dataOffset+8,dataOffset+8+original.readUInt32LE(dataOffset+4));
const pcm=Buffer.concat([Buffer.alloc(rate),speech,Buffer.alloc(rate*12)]);
const header=Buffer.alloc(44);
header.write('RIFF');header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8);
header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);header.writeUInt32LE(rate,24);
header.writeUInt32LE(rate*2,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40);
const micFile=join(dir,'mic.wav');writeFileSync(micFile,Buffer.concat([header,pcm]));
const browser=await chromium.launch({headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+micFile,'--autoplay-policy=no-user-gesture-required']});
try {
  const context=await browser.newContext({viewport:{width:390,height:844},colorScheme:'dark',reducedMotion:'reduce',permissions:['microphone']});
  await context.addInitScript(()=>{
    if(window.top!==window || !navigator.mediaDevices)return;
    const native=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    window.micStreams=[];window.denyNextMic=true;
    navigator.mediaDevices.getUserMedia=async options=>{
      if(window.denyNextMic) {window.denyNextMic=false;throw new DOMException('Fixture permission denied','NotAllowedError');}
      const stream=await native(options);window.micStreams.push(stream);return stream;
    };
  });
  const page=await context.newPage();
  let decline=true, dialogs=0, modelRequests=0, externalPosts=0;
  page.on('dialog',async dialog=>{dialogs++; if(decline)await dialog.dismiss();else await dialog.accept();});
  page.on('request',request=>{if(request.url().includes('huggingface.co'))modelRequests++;if(request.method()==='POST'&&!request.url().startsWith(base))externalPosts++;});
  await page.goto(base+'/learn');
  await page.getByLabel('Ngôn ngữ học',{exact:true}).selectOption('English');
  await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
  const srt='1\n00:00:00,000 --> 00:00:03,000\n'+reference+'\n\n2\n00:00:04,000 --> 00:00:07,000\nThe server does not store passwords.\n';
  await page.locator('input[type=file][accept=".srt,.vtt,text/vtt,application/x-subrip"]').first().setInputFiles({name:'speaking.srt',mimeType:'application/x-subrip',buffer:Buffer.from(srt)});
  await page.waitForURL('**/learn/lesson-*');
  const button=page.getByRole('button',{name:'Luyện nói',exact:true});
  await button.focus(); assert(await button.evaluate(el=>el===document.activeElement)); await button.press('Enter');
  const panel=page.getByRole('region',{name:'Luyện nói nhại theo câu'});
  await panel.getByText(reference,{exact:true}).waitFor();
  await panel.getByText('Bài chỉ có văn bản: có thể tự đọc nhưng không có âm thanh mẫu.',{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.micStreams.length),0);
  const start=panel.getByRole('button',{name:'Bắt đầu ghi âm'});
  await start.click(); await panel.getByText('Quyền micro bị từ chối.',{exact:false}).waitFor();
  await start.click();
  await panel.getByText('Đang ghi âm · tự dừng sau 30 giây',{exact:true}).waitFor();
  assert(await page.evaluate(()=>window.micStreams.at(-1).getTracks().every(t=>t.readyState==='live')));
  await page.waitForTimeout(4300);
  await panel.getByRole('button',{name:'Dừng ghi âm'}).click();
  const audio=panel.locator('audio[aria-label="Nghe bản ghi của bạn"]'); await audio.waitFor();
  assert(await page.evaluate(()=>window.micStreams.at(-1).getTracks().every(t=>t.readyState==='ended')));
  const save=panel.getByRole('button',{name:'Lưu: Hài lòng'});
  assert(await save.isDisabled());
  await audio.evaluate(el=>el.play());
  await save.waitFor(); await page.waitForFunction(()=>Array.from(document.querySelectorAll('button')).some(b=>b.textContent==='Lưu: Hài lòng'&&!b.disabled),{},{timeout:20000});
  const recognize=panel.getByRole('button',{name:'Nhận dạng lời nói trên thiết bị (tùy chọn)'});
  await recognize.click(); await page.waitForFunction(()=>Array.from(document.querySelectorAll('button')).some(b=>b.textContent==='Nhận dạng lời nói trên thiết bị (tùy chọn)'&&!b.disabled));
  assert.equal(dialogs,1);assert.equal(modelRequests,0);
  decline=false;
  await recognize.click();
  const recognized=panel.locator('.tutor-result-card').filter({hasText:'Whisper nhận dạng (có thể sai):'});
  await recognized.waitFor({timeout:180000});
  const text=await recognized.locator('p').first().innerText();
  assert(text.trim().length>0);
  console.log('Actual Whisper on browser-recorded original speech:',JSON.stringify({reference,recognized:text}));
  assert.equal(externalPosts,0);
  // Do not persist ASR text unless user opts in; self-assessment is not graded.
  assert(!(await panel.getByRole('checkbox',{name:'Lưu cả văn bản nhận dạng với kết quả'}).isChecked()));
  await save.click();
  await panel.getByText('Đã lưu tự đánh giá:',{exact:false}).waitFor();
  await panel.getByText('Số lượt tự đánh giá đã lưu cho bài/ngôn ngữ: 1.',{exact:true}).waitFor();
  const records=await page.evaluate(()=>JSON.parse(localStorage.getItem('linguaflow:practice-results')||'[]').filter(x=>x.activity==='speaking-shadowing'));
  assert.equal(records.length,1);assert.equal(records[0].sentence,reference);assert.equal(records[0].selfAssessment,'satisfied');
  assert(!('isCorrect'in records[0]));assert(!('recognizedText'in records[0]));assert(!('blob'in records[0]));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.reload(); await button.click();
  await panel.getByText('Số lượt tự đánh giá đã lưu cho bài/ngôn ngữ: 1.',{exact:true}).waitFor();
  assert.equal(await panel.locator('audio').count(),0);
  // Reload starts a new fixture page, so exercise denial once again then start.
  await start.click(); await panel.getByText('Quyền micro bị từ chối.',{exact:false}).waitFor();
  await start.click(); await panel.getByText('Đang ghi âm · tự dừng sau 30 giây',{exact:true}).waitFor();
  await page.setViewportSize({width:1280,height:900});await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
  await page.getByRole('button',{name:'Học câu',exact:true}).click();
  await page.waitForFunction(()=>window.micStreams.at(-1).getTracks().every(t=>t.readyState==='ended'));
  await button.click();
  assert.equal(await panel.locator('audio').count(),0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log('Verified real recording/playback with file-backed microphone fixture, explicit ASR consent, denial/retry, release on stop/exit, ungraded evidence persistence, no audio persistence/upload, keyboard, 390/1280 and reduced motion.');
} finally {await browser.close();rmSync(dir,{recursive:true,force:true});}
