// Playlist API events are fixtures; the selected NASA captions are fetched live from the publisher.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.LINGUAFLOW_TEST_URL || 'http://localhost:3000';
const list = 'PLG49S3nxzAnl4QDVqK-hOnoqcSKEIDDuv';
const nasa = 'vUQAc0RYjzc';
const unavailable = 'WlOslEy3ztg';
const browser = await chromium.launch({headless:true});
try {
  for (const [width, colorScheme] of [[390, 'dark'], [1280, 'light']]) {
    const page = await browser.newPage({viewport:{width,height:844},colorScheme,reducedMotion:'reduce'});
    const requests = [];
    await page.addInitScript(({nasa, unavailable}) => {
      if (window.top !== window) return;
      window.playlistFixture = [];
      window.YT = { Player: class {
        constructor(iframe, {events}) {
          this.events = events; this.position = 0; this.ids = [unavailable, 'invalid', nasa];
          if (new URL(iframe.src).searchParams.has('list')) window.playlistFixture.push(this);
        }
        ready() { this.events.onReady({target:this}); }
        fail() { this.events.onError({target:this,data:101}); }
        change(index) { this.position = index; this.events.onStateChange({target:this,data:1}); }
        getPlaylist() { return this.ids; }
        getPlaylistIndex() { return this.position; }
        getCurrentTime() { return 0; }
        playVideo() {}
        seekTo() {}
        destroy() { this.destroyed = true; }
      }};
    }, {nasa, unavailable});
    await page.route('https://www.youtube.com/embed**', route => route.fulfill({status:200,contentType:'text/html',body:'<title>Player fixture</title>'}));
    await page.route('**/api/video-lesson?*', async route => {
      const id = new URL(route.request().url()).searchParams.get('id');
      requests.push([id,route.request().method()]);
      if (id === unavailable) return route.fulfill({status:404,json:{code:'catalog_only'}});
      if (id === nasa && route.request().method() === 'GET') return route.continue();
      return route.abort();
    });
    await page.goto(base+'/learn');
    await page.getByLabel('Ngôn ngữ học',{exact:true}).selectOption('English');
    await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
    const input = page.getByRole('textbox',{name:'YouTube video URL'});
    const start = page.getByRole('button',{name:'Bắt đầu học',exact:true});
    const picker = page.getByRole('region',{name:'Chọn video từ YouTube'});
    await input.fill('https://youtube.com/playlist?list='+list);
    await start.click();
    await picker.getByText('Đang chờ YouTube tải danh sách video…',{exact:true}).waitFor();
    assert.equal(requests.length,0);
    await page.waitForFunction(()=>window.playlistFixture.length===1);
    await page.evaluate(()=>window.playlistFixture[0].fail());
    await picker.getByText('Chưa đọc được danh sách phát.',{exact:false}).waitFor();
    assert.equal(await picker.getByRole('button',{name:'Tạo bài từ video',exact:false}).count(),0);
    const retry = picker.getByRole('button',{name:'Thử tải lại danh sách'});
    await retry.focus();
    assert(await retry.evaluate(e=>e===document.activeElement));
    await retry.press('Enter');
    await page.waitForFunction(()=>window.playlistFixture.length===2);
    await page.evaluate(()=>window.playlistFixture[0].ready());
    assert.equal(await picker.getByLabel('Video trong danh sách').count(),0);
    await page.evaluate(()=>window.playlistFixture[1].ready());
    const selection = picker.getByLabel('Video trong danh sách');
    await selection.waitFor();
    assert.equal(await selection.locator('option').count(),2);
    assert.equal(await selection.inputValue(),'0');
    const bounds = await selection.boundingBox();
    assert(bounds && bounds.x>=0 && bounds.x+bounds.width<=width+1);
    const frameBounds = await picker.locator('iframe').boundingBox();
    assert(frameBounds && frameBounds.width<=width && Math.abs(frameBounds.width/frameBounds.height-16/9)<0.1);
    // Unsupported video opens the exact-video recovery flow, not an empty lesson.
    await picker.getByRole('button',{name:'Tạo bài từ video 1/3'}).click();
    const fallback = page.getByRole('region',{name:'Học video này với tệp phụ đề'});
    await fallback.waitFor();
    assert.equal(await fallback.getByRole('link').getAttribute('href'),'https://www.youtube.com/watch?v='+unavailable);
    // Keyboard change selects the third original position (invalid second ID omitted).
    await selection.focus();
    await selection.press('ArrowDown');
    await page.waitForFunction(()=>document.querySelector('#playlist-video')?.value==='2');
    assert.equal(await fallback.count(),0);
    await page.evaluate(()=>window.playlistFixture[1].change(0));
    assert.equal(await selection.inputValue(),'2');
    await page.evaluate(()=>window.playlistFixture[1].fail());
    await picker.getByText('Trình phát không kết nối được.',{exact:false}).waitFor();
    assert.equal(await selection.inputValue(),'2');
    const actual = page.waitForResponse(r=>new URL(r.url()).pathname==='/api/video-lesson'&&new URL(r.url()).searchParams.get('id')===nasa);
    await picker.getByRole('button',{name:'Tạo bài từ video 3/3'}).click();
    const response = await actual;
    assert.equal(response.status(),200);
    const {cues,language}=await response.json();
    assert.equal(language,'en');
    assert(cues.length>0 && cues.every(c=>c.endMs>c.startMs && c.text.trim()));
    await page.waitForURL('**/learn/lesson-*');
    const lessonUrl=page.url();
    await page.locator('button.transcript-item').first().waitFor();
    assert.equal(await page.locator('button.transcript-item').count(),cues.length);
    assert.match(await page.locator('iframe[title="Imported YouTube video"]').getAttribute('src'),new RegExp('/embed/'+nasa));
    const nav = page.getByRole('navigation',{name:'Điều hướng danh sách học'});
    await nav.getByText('Video 3/3 trong danh sách học').waitFor();
    assert.equal(await nav.getByRole('button',{name:'Video tiếp theo',exact:false}).count(),0);
    await page.reload();
    await page.locator('button.transcript-item').first().waitFor();
    await nav.getByText('Video 3/3 trong danh sách học').waitFor();
    const previous = nav.getByRole('button',{name:'Video trước',exact:false});
    const previousBounds = await previous.boundingBox();
    assert(previousBounds && previousBounds.x>=0 && previousBounds.x+previousBounds.width<=width+1);
    await previous.focus();
    await previous.press('Enter');
    const saved = page.getByRole('region',{name:'Danh sách học đã lưu'});
    await saved.waitFor();
    assert.equal(await saved.getByLabel('Video tiếp theo muốn học').inputValue(),'0');
    assert.deepEqual(requests,[[unavailable,'GET'],[nasa,'GET']]);
    await page.reload();
    await saved.waitFor();
    assert.equal(await saved.getByLabel('Video tiếp theo muốn học').inputValue(),'0');
    assert.equal(await picker.count(),0);
    await saved.getByRole('button',{name:'Mở bài video 1/3'}).click();
    await fallback.waitFor();
    assert.equal(await fallback.getByRole('link').getAttribute('href'),'https://www.youtube.com/watch?v='+unavailable);
    // Original authorized caption fixture, not a live transcript of the unavailable video.
    await fallback.getByLabel('Gắn phụ đề cho video này').setInputFiles({
      name:'fixture.srt',mimeType:'application/x-subrip',buffer:Buffer.from('1\n00:00:00,000 --> 00:00:02,000\nThe telescope uses a mirror.\n')
    });
    await page.waitForURL('**/learn/lesson-*');
    await page.locator('button.transcript-item').first().waitFor();
    await nav.getByText('Video 1/3 trong danh sách học').waitFor();
    assert.equal(await nav.getByRole('button',{name:'Video trước',exact:false}).count(),0);
    await nav.getByRole('button',{name:'Video tiếp theo',exact:false}).click();
    await saved.waitFor();
    assert.equal(await saved.getByLabel('Video tiếp theo muốn học').inputValue(),'2');
    await saved.getByRole('button',{name:'Mở bài video 3/3'}).click();
    await page.waitForURL(lessonUrl);
    await nav.getByText('Video 3/3 trong danh sách học').waitFor();
    assert.equal(await page.locator('iframe[title="Imported YouTube video"]').getAttribute('src').then(src=>new URL(src).pathname),'/embed/'+nasa);
    await page.goto(base+'/learn');
    await input.fill('https://youtube.com/playlist?list='+list);
    await start.click();
    await page.waitForFunction(()=>window.playlistFixture.length===1);
    // Editing the input immediately unmounts the previous playlist, preventing stale selection.
    await input.fill('https://youtu.be/'+nasa);
    assert.equal(await picker.count(),0);
    await start.click();
    await page.waitForURL(lessonUrl);
    assert.deepEqual(requests,[[unavailable,'GET'],[nasa,'GET'],[unavailable,'GET']]);
    // Shared watch URL: the primary action still opens the exact video.
    const shared = 'https://www.youtube.com/watch?v='+nasa+'&list='+list+'&index=3';
    await page.goto(base+'/learn');
    await input.fill(shared);
    await start.click();
    await page.waitForURL(lessonUrl);
    assert.deepEqual(requests,[[unavailable,'GET'],[nasa,'GET'],[unavailable,'GET']]);

    // Explicit accompanying-list action prefers the pasted ID, not the player's position.
    await page.goto(base+'/learn');
    await input.fill(shared);
    await page.getByRole('button',{name:'Xem danh sách phát kèm theo'}).click();
    await page.waitForFunction(()=>window.playlistFixture.length===1);
    await page.evaluate(()=>window.playlistFixture[0].ready());
    await selection.waitFor();
    assert.equal(await selection.inputValue(),'2');
    await page.evaluate(()=>window.playlistFixture[0].change(0));
    assert.equal(await selection.inputValue(),'2');
    await selection.selectOption('0');
    await page.evaluate(()=>window.playlistFixture[0].change(2));
    assert.equal(await selection.inputValue(),'0');
    // A player error while selecting a different entry must not block exact-link recovery.
    await page.evaluate(()=>window.playlistFixture[0].fail());
    await picker.getByText('Trình phát không kết nối được.',{exact:false}).waitFor();
    await start.click();
    await page.waitForURL(lessonUrl);
    assert.deepEqual(requests,[[unavailable,'GET'],[nasa,'GET'],[unavailable,'GET']]);

    // With neither saved lesson nor playlist metadata, the same error must still lead
    // to a live caption request for the pasted ID, never the player's alternative ID.
    await page.goto(base+'/learn');
    const second = 'eigL8om7ulM';
    await page.route('**/api/video-lesson?*', async route => {
      const id = new URL(route.request().url()).searchParams.get('id');
      if (id === second && route.request().method() === 'GET') return route.continue();
      return route.fallback();
    });
    await input.fill('https://youtu.be/'+second+'?list='+list);
    await page.getByRole('button',{name:'Xem danh sách phát kèm theo'}).click();
    await page.waitForFunction(()=>window.playlistFixture.length===1);
    await page.evaluate(()=>window.playlistFixture[0].ready());
    await picker.getByText('Không thấy video trong link ở danh sách đã đọc.',{exact:false}).waitFor();
    await page.evaluate(()=>window.playlistFixture[0].fail());
    const liveSecond = page.waitForResponse(r=>new URL(r.url()).pathname==='/api/video-lesson'&&new URL(r.url()).searchParams.get('id')===second);
    await start.click();
    const secondResponse = await liveSecond;
    assert.equal(secondResponse.status(),200);
    const secondCues = (await secondResponse.json()).cues;
    assert(secondCues.length>0);
    await page.waitForURL('**/learn/lesson-*');
    await page.locator('button.transcript-item').first().waitFor();
    assert.equal(await page.locator('button.transcript-item').count(),secondCues.length);
    assert.match(await page.locator('iframe[title="Imported YouTube video"]').getAttribute('src'),new RegExp('/embed/'+second));
    await page.reload();
    await page.locator('button.transcript-item').first().waitFor();
    assert.equal(await page.locator('button.transcript-item').count(),secondCues.length);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth + 2));
    console.log('Shared playlist fixture: exact ID preference, manual override, missing ID and failed player; live NASA fallback '+second+' ('+secondCues.length+' cues), reload at '+width+'px.');
    console.log('Playlist fixture: error, retry, stale callback, keyboard selection, exact fallback and real NASA captions ('+cues.length+' cues), saved reopen at '+width+'px '+colorScheme+'.');
    await page.close();
  }
} finally { await browser.close(); }
