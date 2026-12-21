// Authored transcript and YouTube player fixtures; no live captions or media.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { chromium } from "playwright";
const base = process.env.LINGUAFLOW_TEST_URL || "http://localhost:3000";
const id = "WlOslEy3ztg";
const browser = await chromium.launch({headless:true});
const reference = "Kính thiên văn sử dụng một tấm gương.";
async function setup(page) {
  await page.route("**/*", route=>route.request().url().startsWith(base)
    ? route.continue() : route.abort());
  await page.addInitScript(() => {
    if (window.top !== window) return;
    window.YT = { Player: class {
      constructor(frame,{events}) {setTimeout(()=>events.onReady({target:this}),0);}
      getCurrentTime(){return 0;} seekTo(){} playVideo(){} pauseVideo(){} destroy(){}
    }};
  });
}
try {
  for (const [width,colorScheme] of [[390,"dark"],[1280,"light"]]) {
    const options={viewport:{width,height:844},colorScheme,reducedMotion:"reduce",acceptDownloads:true};
    const source=await browser.newPage(options);
    await setup(source);
    await source.goto(base+"/learn");
    await source.getByLabel("Ngôn ngữ học",{exact:true}).selectOption("English");
    await source.getByLabel("Ngôn ngữ giải thích").selectOption("Vietnamese");
    await source.getByRole("textbox",{name:"YouTube video URL"}).fill("https://youtu.be/"+id);
    await source.getByRole("button",{name:"Dán bản chép lời thay vì tìm phụ đề"}).click();
    const paste=source.getByRole("region",{name:"Dán bản chép lời có mốc giờ"});
    await paste.getByLabel("Bản chép lời",{exact:true}).fill("0:02\nThe telescope uses a mirror.\n0:08\nThe train leaves at 7:15, not 7:50.");
    await paste.getByLabel("Mốc kết thúc",{exact:false}).fill("0:15");
    await paste.getByRole("button",{name:"Kiểm tra bản chép lời"}).click();
    await paste.getByRole("button",{name:"Tạo bài từ bản chép lời"}).click();
    await source.waitForURL("**/learn/lesson-*");
    const url=source.url();
    await source.locator("button.transcript-item").first().click();
    const editor=source.getByRole("region",{name:"Lưu bản dịch để ôn tập"});
    await editor.getByRole("button",{name:"Dùng bản dịch cấu trúc"}).click();
    await editor.getByRole("button",{name:"Lưu bản dịch",exact:true}).click();
    await editor.getByText("Bản dịch theo cấu trúc · chưa xác minh · đã lưu trên thiết bị.",{exact:true}).waitFor();
    await source.goto(base+"/settings");
    const downloading=source.waitForEvent("download");
    await source.getByRole("button",{name:"Export data"}).click();
    const downloaded=await downloading;
    const payload=JSON.parse(await fs.readFile(await downloaded.path(),"utf8"));
    assert.equal(payload.data.portableLessons.length,1);
    const {lesson,cues}=payload.data.portableLessons[0];
    assert.equal(lesson.sourceUrl,"https://www.youtube.com/watch?v="+id);
    assert.deepEqual(cues.map(c=>[c.startMs,c.endMs,c.origin]),[[2000,8000,"pasted-start"],[8000,15000,"pasted-start"]]);
    const target=await browser.newPage(options);
    await setup(target);
    await target.goto(base+"/settings");
    const file=target.getByLabel("Import data");
    const input={name:"backup.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(payload))};
    target.once("dialog",d=>d.dismiss());
    await file.setInputFiles(input);
    await target.getByText("Import cancelled. Existing browser data was kept.").waitFor();
    target.once("dialog",d=>d.accept());
    await file.setInputFiles(input);
    await target.getByText("1 lesson transcript(s) restored; 0 existing lesson(s)",{exact:false}).waitFor();
    target.once("dialog",d=>d.accept());
    await file.setInputFiles(input);
    await target.getByText("0 lesson transcript(s) restored; 1 existing lesson(s)",{exact:false}).waitFor();
    await target.goto(url);
    await target.locator("button.transcript-item").first().click();
    await target.getByText("Bản chép lời do bạn dán · mốc kết thúc ước tính",{exact:false}).waitFor();
    const restoredEditor=target.getByRole("region",{name:"Lưu bản dịch để ôn tập"});
    assert.equal(await restoredEditor.getByRole("textbox",{name:"Bản dịch bạn muốn lưu"}).inputValue(),reference);
    await target.reload();
    await target.locator("button.transcript-item").first().waitFor();
    assert.equal(await target.locator("button.transcript-item").count(),2);
    await target.goto(base+"/settings");
    await file.setInputFiles({name:"invalid.json",mimeType:"application/json",buffer:Buffer.from("{}")});
    await target.getByRole("alert").getByText("This file is not a supported LinguaFlow export.",{exact:false}).waitFor();
    const old=structuredClone(payload);delete old.data.portableLessons;
    target.once("dialog",d=>d.accept());
    await file.setInputFiles({name:"old.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(old))});
    await target.getByText("This older export has no lesson transcripts",{exact:false}).waitFor();
    await target.goto(url);
    await target.locator("button.transcript-item").first().waitFor();
    console.log("Transcript backup, roundtrip, cancellation, duplicates, invalid/old file, reload: "+width+"px "+colorScheme);
    await source.close();await target.close();
  }
} finally {await browser.close();}
