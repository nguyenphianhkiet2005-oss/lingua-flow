// Browser fixture: simulate documented iframe-player callbacks, not actual YouTube playback.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.LINGUAFLOW_TEST_URL || 'http://localhost:3000';
const browser = await chromium.launch({ headless: true });
const id = 'WlOslEy3ztg';
try {
  for (const [width, colorScheme] of [[390, 'dark'], [1280, 'light']]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, colorScheme, reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      if (window.top !== window) return;
      const instances = [];
      window.playerFixture = instances;
      window.YT = { Player: class {
        constructor(iframe, {events}) {
          this.time = 0;
          this.seeks = [];
          this.plays = 0;
          this.events = events;
          instances.push(this);
        }
        ready() { this.events.onReady({target:this}); }
        fail() { this.events.onError({target:this,data:101}); }
        playVideo() { this.plays++; this.events.onStateChange({target:this,data:1}); }
        getCurrentTime() { return this.time; }
        seekTo(seconds) { this.seeks.push(seconds); this.time = seconds; }
        destroy() { this.destroyed = true; }
      } };
    });
    await page.route('https://www.youtube.com/embed/**', route => route.fulfill({status:200,contentType:'text/html',body:'<title>Fixture video</title>'}));
    const methods = [];
    await page.route('**/api/video-lesson?*', async route => {
      const method = route.request().method();
      methods.push(method);
      await route.fulfill({ status: 404, json: { code: method === 'GET' ? 'no_captions' : 'audio_disabled' } });
    });
    await page.goto(base + '/learn');
    await page.getByLabel('Ngôn ngữ học', {exact: true}).selectOption('English');
    await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
    await page.getByRole('textbox', {name: 'YouTube video URL'}).fill('https://youtu.be/' + id);
    await page.getByRole('button', {name: 'Bắt đầu học', exact: true}).click();
    const fallback = page.getByRole('region', {name: 'Học video này với tệp phụ đề'});
    await fallback.waitFor();
    const bounds = await fallback.boundingBox();
    assert(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width + 1);
    assert.equal(await fallback.getByRole('link').getAttribute('href'), 'https://www.youtube.com/watch?v=' + id);
    const input = fallback.getByLabel('Gắn phụ đề cho video này');
    await input.focus();
    assert(await input.evaluate(element => element === document.activeElement));
    await input.setInputFiles({name:'broken.srt', mimeType:'application/x-subrip', buffer:Buffer.from('no timestamps')});
    await page.getByText('Tệp không có phụ đề đọc được.', {exact:false}).waitFor();
    assert(page.url().endsWith('/learn'));
    assert(await fallback.isVisible());
    await input.setInputFiles({name:'telescope.srt', mimeType:'application/x-subrip', buffer:Buffer.from('1\n00:00:01,000 --> 00:00:03,000\nThe telescope uses a mirror.\n\n2\n00:00:04,000 --> 00:00:06,000\nThe mirror helps us see stars.\n')});
    await page.waitForURL('**/learn/lesson-*');
    await page.locator('button.transcript-item').filter({hasText:'The telescope uses a mirror.'}).waitFor();
    await page.locator('iframe[title="Imported YouTube video"]').waitFor();
    assert.match(await page.locator('iframe[title="Imported YouTube video"]').getAttribute('src'), /\/embed\/WlOslEy3ztg/);
    const lessonUrl = page.url();
    const replay = page.getByRole('button', {name:'Nghe lại câu',exact:true});
    const sentences = page.locator('button.transcript-item');
    await page.waitForFunction(() => window.playerFixture.length === 1);
    await page.getByText('Đang kết nối trình phát YouTube…', {exact:false}).waitFor();
    assert(await replay.isDisabled());
    await sentences.nth(1).click();
    assert.equal(await page.evaluate(() => window.playerFixture[0].seeks.length),0);
    await page.evaluate(() => window.playerFixture[0].ready());
    await page.getByText('Đã kết nối điều khiển video.',{exact:true}).waitFor();
    await replay.click();
    assert.deepEqual(await page.evaluate(() => window.playerFixture[0].seeks),[4]);
    assert.equal(await page.evaluate(() => window.playerFixture[0].plays),1);
    await page.evaluate(() => { window.playerFixture[0].time = 1.5; });
    await page.waitForFunction(() => document.querySelector('button.transcript-item.active')?.textContent.includes('The telescope uses a mirror.'));
    await page.evaluate(() => window.playerFixture[0].fail());
    await page.getByText('Không thể điều khiển video YouTube trong trang này.', {exact:false}).waitFor();
    assert(await replay.isDisabled());
    await page.getByRole('button',{name:'Câu sau',exact:true}).click();
    assert(await sentences.nth(1).evaluate(el => el.classList.contains('active')));
    assert.equal(await page.evaluate(() => window.playerFixture[0].seeks.length),1);
    const external = page.getByRole('link',{name:'Mở trên YouTube (tab mới)'});
    assert.equal(await external.getAttribute('href'),'https://www.youtube.com/watch?v='+id+'&t=4s');
    assert.equal(await external.getAttribute('rel'),'noopener noreferrer');
    const retry = page.getByRole('button',{name:'Thử kết nối lại video'});
    await retry.focus();
    assert(await retry.evaluate(el => el === document.activeElement));
    const bounds2 = await retry.boundingBox();
    assert(bounds2 && bounds2.x >= 0 && bounds2.x + bounds2.width <= width + 1);
    await retry.press('Enter');
    await page.waitForFunction(() => window.playerFixture.length === 2);
    await page.evaluate(() => { window.playerFixture[0].ready(); window.playerFixture[0].fail(); });
    assert(await replay.isDisabled());
    await page.evaluate(() => window.playerFixture[1].ready());
    await page.getByText('Đã kết nối điều khiển video.',{exact:true}).waitFor();
    await replay.click();
    assert.deepEqual(await page.evaluate(() => window.playerFixture[1].seeks),[4]);
    assert.equal(page.url(),lessonUrl);
    console.log('Fixture: readiness, seek, clock sync, playback error, offline sentence study, retry and stale callback protection passed at '+width+'px.');
    await page.reload();
    await page.locator('button.transcript-item').filter({hasText:'The telescope uses a mirror.'}).waitFor();
    await page.locator('button.transcript-item').filter({hasText:'The mirror helps us see stars.'}).waitFor();
    const record = await page.evaluate(() => JSON.parse(localStorage.getItem('linguaflow:lessons') || '[]').find(lesson => location.pathname.endsWith(lesson.id)));
    assert.equal(record.sourceType, 'youtube');
    assert.equal(record.sourceUrl, 'https://www.youtube.com/watch?v=' + id);
    assert.equal(record.source, 'YouTube · Phụ đề từ tệp');
    assert.equal(record.sourceLanguage, 'English');
    assert.equal(record.targetLanguage, 'Vietnamese');
    await page.goto(base + '/learn');
    await page.getByRole('textbox', {name: 'YouTube video URL'}).fill('https://www.youtube.com/watch?v=' + id);
    await page.getByRole('button', {name: 'Bắt đầu học', exact: true}).click();
    await page.waitForURL(lessonUrl);
    assert.deepEqual(methods, ['GET', 'POST']);
    console.log(`Fixture fallback, invalid retry, reload, metadata and cached re-open passed at ${width}px (${colorScheme}).`);
    await page.close();
  }
} finally {
  await browser.close();
}
