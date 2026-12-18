// Original authored transcript and IFrame callbacks are fixtures; no provider or YouTube media used.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base = process.env.LINGUAFLOW_TEST_URL || 'http://localhost:3000';
const firstId = 'WlOslEy3ztg', secondId = '95NEPMw5ghc';
const browser = await chromium.launch({ headless: true });
try {
  for (const [width, colorScheme] of [[390,'dark'], [1280,'light']]) {
    const page = await browser.newPage({viewport:{width,height:844},colorScheme,reducedMotion:'reduce',serviceWorkers:'block'});
    const requests = [];
    const externalPosts = [];
    const outbound = [];
    // The embedded player is a fixture, so prevent genuine third-party traffic.
    // Also assert that transcript data never leaves the app, including URL parameters.
    await page.route('**/*', route => {
      const request=route.request();
      if (!request.url().startsWith(base)) {
        const payload=(request.postData() ?? '') + request.url();
        if (/telescope|unauthorized.network.traffic|train.leaves|server.does.not.accept/i.test(payload)) outbound.push(new URL(request.url()).origin);
        if (request.method()==='POST') externalPosts.push(new URL(request.url()).origin+new URL(request.url()).pathname);
        return route.abort();
      }
      return route.continue();
    });
    await page.route('**/api/video-lesson?*', route => {
      requests.push(route.request().method());
      return route.fulfill({status:404,json:{code:'catalog_only'}});
    });
    await page.route('https://www.youtube.com/embed**', route => route.fulfill({status:200,contentType:'text/html',body:'<title>Player fixture</title>'}));
    await page.addInitScript(({firstId,secondId}) => {
      if (window.top !== window) return;
      window.YT = {Player: class {
        constructor(frame,{events}) { this.frame=frame; this.events=events; setTimeout(()=>events.onReady({target:this}),0); }
        getPlaylist(){return [firstId,secondId];}
        getPlaylistIndex(){return 0;}
        getCurrentTime(){return 0;}
        seekTo(){}
        playVideo(){}
        pauseVideo(){}
        destroy(){}
      }};
    },{firstId,secondId});
    await page.goto(base+'/learn');
    await page.getByLabel('Ngôn ngữ học',{exact:true}).selectOption('English');
    await page.getByLabel('Ngôn ngữ giải thích').selectOption('Vietnamese');
    const url = page.getByRole('textbox',{name:'YouTube video URL'});
    const paste = page.getByRole('region',{name:'Dán bản chép lời có mốc giờ'});
    await url.fill('https://youtu.be/'+firstId);
    await page.getByRole('button',{name:'Dán bản chép lời thay vì tìm phụ đề'}).click();
    await paste.waitFor();
    assert.equal(requests.length,0);
    const box=await paste.boundingBox();
    assert(box && box.x>=0 && box.x+box.width<=width+1);
    const text = paste.getByLabel('Bản chép lời',{exact:true});
    const end = paste.getByLabel('Mốc kết thúc',{exact:false});
    await text.fill('The telescope uses a mirror.');
    await end.fill('0:15');
    await paste.getByRole('button',{name:'Kiểm tra bản chép lời'}).click();
    await paste.getByRole('alert').waitFor();
    assert.equal(await paste.getByRole('button',{name:'Tạo bài từ bản chép lời'}).count(),0);
    await text.fill('0:02\nThe telescope uses a mirror.\n0:08\nThe train leaves at 7:15, not 7:50.');
    await end.fill('0:08');
    await paste.getByRole('button',{name:'Kiểm tra bản chép lời'}).click();
    await paste.getByText('Nhập mốc kết thúc sau mốc cuối cùng',{exact:false}).waitFor();
    await end.fill('0:15');
    await paste.getByRole('button',{name:'Kiểm tra bản chép lời'}).press('Enter');
    await paste.getByText('2 đoạn có mốc bắt đầu hợp lệ').waitFor();
    await paste.getByRole('button',{name:'Tạo bài từ bản chép lời'}).click();
    await page.waitForURL('**/learn/lesson-*');
    const lesson = page.url();
    await page.locator('button.transcript-item').first().waitFor();
    const items = page.locator('button.transcript-item');
    assert.equal(await items.count(),2);
    const telescopeReference = 'Kính thiên văn sử dụng một tấm gương.';
    const trainReference = 'Tàu khởi hành lúc 7:15, không phải 7:50.';
    await items.nth(0).getByText(telescopeReference,{exact:false}).waitFor();
    await items.nth(1).getByText(trainReference,{exact:false}).waitFor();
    await items.nth(0).click();
    const editor = page.getByRole('region',{name:'Lưu bản dịch để ôn tập'});
    await editor.getByRole('button',{name:'Dùng bản dịch cấu trúc'}).click();
    assert.equal(await editor.getByRole('textbox',{name:'Bản dịch bạn muốn lưu'}).inputValue(),telescopeReference);
    await editor.getByRole('button',{name:'Lưu bản dịch',exact:true}).click();
    await editor.getByText('Bản dịch theo cấu trúc · chưa xác minh · đã lưu trên thiết bị.',{exact:true}).waitFor();
    await page.getByText('Bản chép lời do bạn dán · mốc kết thúc ước tính',{exact:false}).waitFor();
    assert.match(await page.locator('iframe[title="Imported YouTube video"]').getAttribute('src'),new RegExp('/embed/'+firstId));
    await page.getByRole('button',{name:'Luyện nghe',exact:true}).click();
    await page.getByText('Bản chép lời chỉ có mốc bắt đầu.',{exact:false}).waitFor();
    assert.equal(await page.getByRole('button',{name:'Phát đoạn nghe'}).count(),0);
    await page.getByRole('button',{name:'Luyện nói',exact:true}).click();
    await page.getByText('Bản chép lời chỉ có mốc bắt đầu.',{exact:false}).waitFor();
    await page.reload();
    await page.locator('button.transcript-item').first().waitFor();
    await page.getByText('Bản chép lời do bạn dán · mốc kết thúc ước tính',{exact:false}).waitFor();
    const record=await page.evaluate(()=>JSON.parse(localStorage.getItem('linguaflow:lessons')).find(item=>location.pathname.endsWith(item.id)));
    assert.equal(record.sourceUrl,'https://www.youtube.com/watch?v='+firstId);
    assert.equal(record.sourceLanguage,'English');
    assert.equal(record.targetLanguage,'Vietnamese');
    await items.nth(0).click();
    assert.equal(await editor.getByRole('textbox',{name:'Bản dịch bạn muốn lưu'}).inputValue(),telescopeReference);
    await page.goto(base+'/learn');
    await url.fill('https://youtu.be/'+firstId);
    await page.getByRole('button',{name:'Bắt đầu học',exact:true}).click();
    await page.waitForURL(lesson);
    assert.equal(requests.length,0);
    await page.goto(base+'/learn');
    await url.fill('https://youtube.com/playlist?list=PLabc123');
    await page.getByRole('button',{name:'Bắt đầu học',exact:true}).click();
    const picker=page.getByRole('region',{name:'Chọn video từ YouTube'});
    await picker.getByLabel('Video trong danh sách').selectOption('1');
    await picker.getByRole('button',{name:'Dán bản chép lời cho video đã chọn'}).click();
    await paste.waitFor();
    assert.match(await paste.getByRole('link').getAttribute('href'),new RegExp(secondId));
    // Changing selected video clears any stale text before import.
    await text.fill('0:01 Old selection');
    await picker.getByLabel('Video trong danh sách').selectOption('0');
    assert.equal(await paste.count(),0);
    await picker.getByLabel('Video trong danh sách').selectOption('1');
    await picker.getByRole('button',{name:'Tạo bài từ video 2/2'}).click();
    const recovery=page.getByRole('region',{name:'Học video này với tệp phụ đề'});
    await recovery.waitFor();
    await recovery.getByRole('button',{name:'Dán bản chép lời thay cho tệp'}).click();
    await paste.waitFor();
    assert.equal(await text.inputValue(),'');
    await text.fill('0:01 The server does not accept connections from outside the network.\n0:05 The firewall blocks unauthorized network traffic.');
    await end.fill('0:10');
    await paste.getByRole('button',{name:'Kiểm tra bản chép lời'}).click();
    await paste.getByRole('button',{name:'Tạo bài từ bản chép lời'}).click();
    await page.waitForURL('**/learn/lesson-*');
    await page.getByRole('navigation',{name:'Điều hướng danh sách học'}).getByText('Video 2/2 trong danh sách học').waitFor();
    assert.deepEqual(requests,['GET']);
    assert.deepEqual(outbound,[]);
    // YouTube's standard player script can attempt its own logging, even with fixture events.
    // It is blocked above. No other external POST or transcript-bearing request is allowed.
    assert.deepEqual(externalPosts.filter(url=>!url.startsWith('https://www.youtube.com/') && !url.startsWith('https://jnn-pa.googleapis.com/')),[]);
    console.log('Blocked YouTube player telemetry attempts: '+externalPosts.length);
    console.log('Paste transcript fixture direct (zero API), validation, reload, cached reopen, approximate timing, withheld clip practice, two reference translations saved/reopened, playlist fallback passed at '+width+'px '+colorScheme+'.');
    await page.close();
  }
} finally { await browser.close(); }
