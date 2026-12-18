// Real NASA-hosted MP4 and real publisher captions; no media or API fixture.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.LINGUAFLOW_TEST_URL || 'http://localhost:3000';
const browser = await chromium.launch({headless:true});
try {
  const page = await browser.newPage({viewport:{width:390,height:844}, reducedMotion:'reduce',colorScheme:'dark'});
  // Simulate YouTube being unavailable without replacing the actual NASA media.
  await page.route('https://www.youtube.com/**', route => route.abort());
  await page.goto(base + '/learn');
  await page.getByLabel('Ngôn ngữ học', {exact:true}).selectOption('English');
  await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
  await page.getByRole('textbox',{name:'YouTube video URL'}).fill('https://youtu.be/vUQAc0RYjzc');
  const captionResponse = page.waitForResponse(r => new URL(r.url()).pathname === '/api/video-lesson' && r.request().method() === 'GET');
  await page.getByRole('button',{name:'Bắt đầu học',exact:true}).click();
  const response = await captionResponse;
  assert.equal(response.status(),200);
  const {cues} = await response.json();
  assert(cues.length > 3);
  await page.waitForURL('**/learn/lesson-*');
  await page.getByRole('button',{name:'Phát từ NASA',exact:true}).click();
  const video = page.locator('video.imported-video');
  await video.waitFor();
  assert.match(await video.getAttribute('src'), /^https:\/\/assets\.science\.nasa\.gov\//);
  await page.waitForFunction(() => {
    const v = document.querySelector('video.imported-video');
    return v?.readyState >= 1 && Number.isFinite(v.duration);
  },null,{timeout:90000});
  const duration = await video.evaluate(v=>v.duration);
  assert(duration > cues.at(-1).endMs / 1000 - 1, 'publisher captions must fit actual media');
  await video.evaluate(v=>{v.muted=true;});
  await page.locator('button.transcript-item').nth(2).click();
  await page.waitForFunction(start => {
    const v = document.querySelector('video.imported-video');
    return !v.paused && v.currentTime > start + .15;
  },cues[2].startMs/1000,{timeout:60000});
  const played = await video.evaluate(v=>v.currentTime);
  assert(played < cues[2].endMs/1000 + 3);
  await video.evaluate(v=>v.pause());
  assert.equal(await page.locator('button.transcript-item').count(), cues.length);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth + 2));
  await page.getByRole('button',{name:'Quay lại YouTube',exact:true}).click();
  await page.locator('iframe[title="Imported YouTube video"]').waitFor();
  assert.equal(await video.count(),0);
  assert.equal(await page.locator('button.transcript-item').count(), cues.length);
  console.log('LIVE publisher MP4: NASA duration '+duration+'s; '+cues.length+' live cues; real time advanced to '+played+'s after selecting cue 3; switch back and mobile layout passed.');
  await page.close();
} finally { await browser.close(); }
