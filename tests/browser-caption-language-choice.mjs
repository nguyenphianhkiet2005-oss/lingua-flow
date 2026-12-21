// Live publisher captions + deliberately isolated synthetic provider response.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.LINGUAFLOW_TEST_URL || 'http://localhost:3000';
const id = 'vUQAc0RYjzc';
const unknownId = 'abc123_XYZ0';
const browser = await chromium.launch({headless:true});
try {
  for (const [width, colorScheme] of [[390, 'dark'], [1280, 'light']]) {
    const page = await browser.newPage({viewport:{width,height:844},colorScheme,reducedMotion:'reduce'});
    const requests = [];
    await page.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== new URL(base).origin) {
        if (url.hostname === 'www.youtube.com' && url.pathname.startsWith('/embed/')) return route.fulfill({contentType:'text/html',body:'<title>Player fixture</title>'});
        return route.abort();
      }
      if (url.pathname === '/api/video-lesson') {
        const video = url.searchParams.get('id');
        requests.push(video);
        if (video === unknownId) return route.fulfill({status:200,json:{
          cues:[{id:'cue-unknown',cueIndex:0,text:'An original test sentence.',normalizedText:'An original test sentence.',startMs:0,endMs:2000}]
        }});
      }
      return route.continue();
    });
    const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('linguaflow:lessons') || '[]').filter(l => l.sourceType === 'youtube'));
    const library = async (language) => {
      await page.goto(base + '/learn');
      await page.getByLabel('Ngôn ngữ học',{exact:true}).selectOption(language);
      await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
      await page.waitForFunction(expected => document.querySelector('#library-language')?.value===expected, language);
      console.log('Requested pair',language,'Vietnamese');
    };
    const submit = async video => {
      await page.getByRole('textbox',{name:'YouTube video URL'}).fill('https://youtu.be/'+video);
      await page.getByRole('button',{name:'Bắt đầu học',exact:true}).click();
    };
    await library('French');
    const choice = page.getByRole('region',{name:'Ngôn ngữ phụ đề khác lựa chọn'});
    const live = page.waitForResponse(r=>new URL(r.url()).pathname==='/api/video-lesson'&&new URL(r.url()).searchParams.get('id')===id);
    await submit(id);
    const response = await live;
    assert.equal(response.status(),200);
    const {cues,language} = await response.json();
    assert.equal(language,'en');
    assert(cues.length > 0);
    await choice.waitFor();
    await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-labelledby')==='caption-language-choice');
    assert.equal((await read()).length,0);
    assert((await choice.innerText()).includes('French')&&(await choice.innerText()).includes('English'));
    const bounds = await choice.boundingBox();
    assert(bounds && bounds.x>=0 && bounds.x+bounds.width<=width+1);
    const accept = choice.getByRole('button',{name:'Mở bài English → Vietnamese'});
    await accept.focus();
    await accept.press('Enter');
    await page.waitForURL('**/learn/lesson-*');
    await page.locator('button.transcript-item').first().waitFor();
    assert.equal(await page.locator('button.transcript-item').count(),cues.length);
    const englishUrl = page.url();
    assert.equal((await read())[0].sourceLanguage,'English');
    await page.reload();
    await page.locator('button.transcript-item').first().waitFor();
    assert.equal(await page.locator('button.transcript-item').count(),cues.length);
    await library('French');
    await submit(id);
    await choice.waitFor();
    assert((await choice.innerText()).includes('bài đã lưu'));
    assert.equal(requests.length,1);
    await page.getByLabel('Ngôn ngữ giải thích').selectOption('German');
    assert.equal(await choice.count(),0);
    await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
    await submit(id);
    await choice.waitFor();
    assert.equal(requests.length,1);
    await choice.getByRole('button',{name:'Chọn phụ đề khác hoặc tệp trên máy'}).click();
    const fallback = page.getByRole('region',{name:'Học video này với tệp phụ đề'});
    await fallback.waitFor();
    assert.equal(await fallback.getByRole('link').getAttribute('href'),'https://www.youtube.com/watch?v='+id);
    await fallback.getByLabel('Gắn phụ đề cho video này').setInputFiles({
      name:'original-french.srt',mimeType:'application/x-subrip',
      buffer:Buffer.from('1\n00:00:01,000 --> 00:00:03,000\nLe laboratoire ferme à midi.\n')
    });
    await page.waitForURL('**/learn/lesson-*');
    await page.locator('button.transcript-item').filter({hasText:'Le laboratoire ferme à midi.'}).waitFor();
    const frenchUrl = page.url();
    assert.notEqual(frenchUrl,englishUrl);
    assert.deepEqual((await read()).map(l=>l.sourceLanguage).sort(),['English','French']);
    await page.reload();
    await page.locator('button.transcript-item').filter({hasText:'Le laboratoire ferme à midi.'}).waitFor();
    await library('English');
    await submit(id);
    await page.waitForURL(englishUrl);
    await page.locator('button.transcript-item').first().waitFor();
    assert.equal(await page.locator('button.transcript-item').count(),cues.length);
    await library('French');
    await submit(id);
    await page.waitForURL(frenchUrl);
    assert.equal(requests.length,1);
    await library('English');
    await submit(unknownId);
    await page.getByRole('alert').filter({hasText:'Nguồn phụ đề không xác định được ngôn ngữ'}).waitFor();
    await fallback.waitFor();
    assert.equal((await read()).length,2);
    assert.equal(await choice.count(),0);
    assert.deepEqual(requests,[id,unknownId]);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
    console.log('LIVE NASA '+cues.length+' English cues: explicit French→English confirmation, reload, cached mismatch/cancel, separate authored French fixture and exact-pair reopens; unknown-language synthetic response blocked; '+width+'px '+colorScheme+'. No model or external provider calls.');
    await page.close();
  }
} finally { await browser.close(); }
