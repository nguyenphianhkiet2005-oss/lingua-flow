// Verify migrated publisher captions against the real publisher, not mocked responses.
// Requires Playwright; run against a local production build or the deployed site.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.LINGUAFLOW_TEST_URL || 'http://localhost:3000';
const videos = [
  ['vUQAc0RYjzc', 'https://science.nasa.gov/svs/how-nasa-unlocks-the-moons-mysteries/'],
  ['eigL8om7ulM', 'https://science.nasa.gov/svs/roadmap-to-the-moon-lro-to-artemis/'],
  ['ncd11lvOhZo', 'https://science.nasa.gov/svs/how-astronauts-will-observe-the-moon-with-artemis-ii/'],
  ['EI9vWvtl9lA', 'https://science.nasa.gov/svs/osiris-rex-social-media-interviews/'],
  ['HOWy7EY4sHs', 'https://science.nasa.gov/svs/osiris-rex-social-media-interviews/'],
];
const browser = await chromium.launch({headless:true});
try {
  for (const [index, [id, source]] of videos.entries()) {
    const width = index === 0 ? 390 : 1280;
    const page = await browser.newPage({viewport:{width,height:844}, reducedMotion:'reduce', colorScheme:index===0?'dark':'light'});
    await page.goto(base + '/learn');
    await page.getByLabel('Ngôn ngữ học', {exact:true}).selectOption('English');
    await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
    await page.getByRole('textbox', {name:'YouTube video URL'}).fill('https://youtu.be/' + id);
    const actual = page.waitForResponse(response => new URL(response.url()).pathname === '/api/video-lesson' && new URL(response.url()).searchParams.get('id') === id && response.request().method() === 'GET');
    await page.getByRole('button', {name:'Bắt đầu học',exact:true}).click();
    const response = await actual;
    assert.equal(response.status(), 200, 'Live caption source failed for ' + id);
    const {cues,language} = await response.json();
    assert.equal(language,'en');
    assert(cues.length > 0 && cues.every(cue => cue.text?.trim() && cue.startMs >= 0 && cue.endMs > cue.startMs));
    await page.waitForURL('**/learn/lesson-*');
    await page.locator('button.transcript-item').first().waitFor();
    assert.equal(await page.locator('button.transcript-item').count(), cues.length);
    assert((await page.locator('button.transcript-item').first().innerText()).includes(cues[0].normalizedText));
    await page.locator('iframe[title="Imported YouTube video"]').waitFor();
    assert.match(await page.locator('iframe[title="Imported YouTube video"]').getAttribute('src'), new RegExp('/embed/' + id));
    const lessonUrl = page.url();
    await page.reload();
    await page.locator('button.transcript-item').first().waitFor();
    const record = await page.evaluate(() => JSON.parse(localStorage.getItem('linguaflow:lessons') || '[]').find(lesson => location.pathname.endsWith(lesson.id)));
    assert.equal(record.captionSourceUrl, source);
    assert.equal(record.sourceLanguage,'English');
    assert.equal(record.targetLanguage,'Vietnamese');
    await page.goto(base + '/learn');
    const requests = [];
    await page.route('**/api/video-lesson?*', route => {requests.push(route.request().url()); return route.abort();});
    await page.getByRole('textbox', {name:'YouTube video URL'}).fill('https://www.youtube.com/watch?v=' + id);
    await page.getByRole('button', {name:'Bắt đầu học',exact:true}).click();
    await page.waitForURL(lessonUrl);
    assert.equal(requests.length,0);
    console.log('Live NASA captions: ' + id + ' — ' + cues.length + ' timed cues; lesson, reload and cached reopen passed at ' + width + 'px.');
    await page.close();
  }
} finally { await browser.close(); }
