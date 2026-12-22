// Real NASA-hosted WebM and real publisher captions; no media or API fixture.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.LINGUAFLOW_TEST_URL || 'http://localhost:3000';
const browser = await chromium.launch({headless:true,channel:"chromium"});
try {
  for (const [id,width,scheme,mediaFile] of [
    ['vUQAc0RYjzc',390,'dark','14383_LunarDiscoveriesLRO_YouTubeHD.webm'],
    ['EI9vWvtl9lA',390,'dark','13207_Amy_Simon_First_Sights.webm'],
    ['HOWy7EY4sHs',1280,'light','13207_Amy_Simon_Spectrometers.webm'],
  ]) {
  const page = await browser.newPage({viewport:{width,height:844}, reducedMotion:'reduce',colorScheme:scheme});
  // Simulate YouTube being unavailable without replacing the actual NASA media.
  await page.route('https://www.youtube.com/**', route => route.abort());
  page.on('response', r=>{if(r.url().includes('assets.science.nasa.gov')) console.log('Media response',r.status(),r.url());});
  page.on('requestfailed', r=>{if(r.url().includes('assets.science.nasa.gov')) console.log('Media failed',r.failure(),r.url());});
  await page.goto(base + '/learn');
  await page.getByLabel('Ngôn ngữ học', {exact:true}).selectOption('English');
  await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
  const article = id === 'vUQAc0RYjzc'
    ? 'https://science.nasa.gov/svs/how-nasa-unlocks-the-moons-mysteries/'
    : 'https://science.nasa.gov/svs/osiris-rex-social-media-interviews/';
  const input = page.getByRole('textbox',{name:'YouTube video URL'});
  const requests = [];
  page.on('request', request => {
    if(new URL(request.url()).pathname === '/api/video-lesson') requests.push(request.url());
  });
  await input.fill('https://science.nasa.gov.evil.example/svs/osiris-rex-social-media-interviews/');
  await page.getByRole('button',{name:'Bắt đầu học',exact:true}).click();
  await page.getByRole('alert').filter({hasText:'Dán link video YouTube'}).waitFor();
  assert.equal(requests.length,0);
  await input.fill(article + '?utm_source=share');
  const picker = page.getByLabel('Chọn video trên trang NASA');
  if(id !== 'vUQAc0RYjzc') {
    await page.getByRole('button',{name:'Bắt đầu học',exact:true}).click();
    await page.getByRole('alert').filter({hasText:'Trang này có nhiều video'}).waitFor();
    assert.equal(requests.length,0);
    await picker.selectOption(id);
    await input.fill('https://youtu.be/'+id);
    await input.fill(article);
    assert.equal(await picker.inputValue(),'');
    await picker.selectOption(id);
  } else assert.equal(await picker.count(),0);
  const captionResponse = page.waitForResponse(r => new URL(r.url()).pathname === '/api/video-lesson' && r.request().method() === 'GET');
  await page.getByRole('button',{name:'Bắt đầu học',exact:true}).click();
  const response = await captionResponse;
  assert.equal(response.status(),200);
  assert.equal(new URL(response.url()).searchParams.get('id'),id);
  const {cues,language} = await response.json();
  assert.equal(language,'en');
  assert(cues.length > 3);
  await page.waitForURL('**/learn/lesson-*');
  await page.getByRole('button',{name:'Phát từ NASA',exact:true}).click();
  const video = page.locator('video.imported-video');
  await video.waitFor();
  assert.match(await video.getAttribute('src'), /^https:\/\/assets\.science\.nasa\.gov\//);
  assert.equal(new URL(await video.getAttribute('src')).pathname.split('/').pop(),mediaFile);
  await page.waitForFunction(() => {
    const v = document.querySelector('video.imported-video');
    return v?.readyState >= 1 && Number.isFinite(v.duration);
  },null,{timeout:45000}).catch(async error=>{
    console.log('Media state',await video.evaluate(v=>({readyState:v.readyState,networkState:v.networkState,error:v.error?.message,canPlay:v.canPlayType('video/webm'),src:v.currentSrc})));
    throw error;
  });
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
  if(id !== 'vUQAc0RYjzc') {
    // Live publisher caption cue, not a fixture or an inferred timing.
    const cue = cues[2];
    assert(cue.endMs-cue.startMs>=500 && cue.endMs-cue.startMs<=30000);
    await page.getByRole('button',{name:'Luyện nghe',exact:true}).click();
    const panel = page.getByRole('region',{name:'Luyện nghe chép chính tả'});
    await panel.getByRole('button',{name:'Phát đoạn nghe',exact:true}).click();
    await panel.getByText('Trình phát đã đi hết đoạn.',{exact:false}).waitFor({timeout:40000});
    const replay = await video.evaluate(v=>({time:v.currentTime,paused:v.paused}));
    assert(replay.paused && replay.time>=cue.endMs/1000-.1 && replay.time<=cue.endMs/1000+.8, JSON.stringify(replay));
    await panel.getByRole('textbox',{name:'Nhập lời thoại bạn nghe được'}).fill(cue.text);
    await panel.getByRole('button',{name:'Kiểm tra chính tả'}).click();
    await panel.getByText('Khớp lời thoại!',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Học câu',exact:true}).click();
    console.log('LIVE_BOUNDED_REPLAY '+JSON.stringify({id,startMs:cue.startMs,endMs:cue.endMs,replay}));
  }
  assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth + 2));
  await page.getByRole('button',{name:'Quay lại YouTube',exact:true}).click();
  await page.locator('iframe[title="Imported YouTube video"]').waitFor();
  assert.equal(await video.count(),0);
  assert.equal(await page.locator('button.transcript-item').count(), cues.length);
  await page.reload();
  await page.locator('button.transcript-item').first().waitFor();
  assert.equal(await page.locator('button.transcript-item').count(),cues.length);
  await page.getByRole('button',{name:'Phát từ NASA',exact:true}).click();
  await video.waitFor();
  assert.equal(new URL(await video.getAttribute('src')).pathname.split('/').pop(),mediaFile);
  if(id !== 'vUQAc0RYjzc') console.log('LIVE_CUE_SAMPLE '+JSON.stringify({id,cue:cues[2].normalizedText,startMs:cues[2].startMs,endMs:cues[2].endMs}));
  console.log('LIVE publisher WebM: '+id+' NASA duration '+duration+'s; '+cues.length+' live cues; real time advanced to '+played+'s after selecting cue 3; switch back and reload passed at '+width+'px.');
  const lessonUrl = page.url();
  await page.goto(base+'/learn');
  await page.route('**/api/video-lesson?*',route=>route.abort());
  await page.getByRole('textbox',{name:'YouTube video URL'}).fill(article);
  if(id !== 'vUQAc0RYjzc') await page.getByLabel('Chọn video trên trang NASA').selectOption(id);
  await page.getByRole('button',{name:'Bắt đầu học',exact:true}).click();
  await page.waitForURL(lessonUrl);
  assert.equal(requests.length,1,'reopen same exact lesson without more requests');
  console.log('LIVE publisher article link, exact ID selection and cached reopen passed: '+id);
  await page.close();
  }
} finally { await browser.close(); }
