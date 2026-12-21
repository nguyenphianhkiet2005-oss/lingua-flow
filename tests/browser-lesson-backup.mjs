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

async function readStorage(page, incomingId) {
  return page.evaluate(async (id) => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open("linguaflow", 2);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    try {
      const tx = db.transaction(["media_assets", "saved_sentences"], "readonly");
      const read = (store, key) => new Promise((resolve, reject) => {
        const req=key===undefined ? tx.objectStore(store).getAll() : tx.objectStore(store).get(key);
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
      const [runtime, existing, orphan, answers] = await Promise.all([
        read("media_assets","lesson-runtime:"+id),
        read("media_assets","lesson-runtime:existing-lesson"),
        read("media_assets","lesson-runtime:orphan-collision"),
        read("saved_sentences"),
      ]);
      return { lessons:JSON.parse(localStorage.getItem("linguaflow:lessons")||"[]"),
        localAnswers:JSON.parse(localStorage.getItem("linguaflow:saved-sentences")||"[]"),
        pending:localStorage.getItem("linguaflow:saved-sentences:pending"),
        runtime:runtime && {cues:runtime.cues,marker:runtime.portableRestoreLesson},
        existing:existing && {text:await existing.blob.text(),cues:existing.cues},
        orphan:orphan && {text:await orphan.blob.text(),cues:orphan.cues},
        answers:answers.map(a=>({id:a.id,translation:a.translation})) };
    } finally {db.close();}
  },incomingId);
}

async function exerciseFailure(options, payload, mode) {
  const page=await browser.newPage(options);
  await setup(page);
  await page.goto(base+"/settings");
  const incoming=payload.data.portableLessons[0];
  const answer=payload.data.savedSentences.find(s=>s.lessonId===incoming.lesson.id);
  assert(answer,"fixture must contain an actual saved lesson answer");
  const oldAnswer={id:"existing-answer",sourceText:"Existing sentence.",translation:"Câu đã có.",translationOrigin:"learner",source:"Existing",language:"English",targetLanguage:"Vietnamese",savedAt:"2026-12-21T00:00:00Z"};
  const existingLesson={...incoming.lesson,id:"existing-lesson",title:"Existing local media",sourceType:"local"};
  const orphanLesson={...incoming.lesson,id:"orphan-collision",title:"Collision must not be attached"};
  const filePayload=structuredClone(payload);
  filePayload.data.portableLessons.push({lesson:orphanLesson,cues:incoming.cues});
  await page.waitForFunction(()=>localStorage.getItem("linguaflow:saved-sentences")!==null);
  await page.evaluate(async ({oldAnswer,existingLesson,cues})=>{
    const db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open("linguaflow",2);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(["media_assets","saved_sentences","migration_journal"],"readwrite");
      const media=tx.objectStore("media_assets");
      for(const [id,text] of [["existing-lesson","existing-media"],["orphan-collision","orphan-media"]]) {
        media.put({id:"lesson-runtime:"+id,lessonId:id,kind:"lesson-runtime",fileName:id+".wav",blob:new Blob([text],{type:"audio/wav"}),cues});
      }
      tx.objectStore("saved_sentences").put(oldAnswer);
      tx.objectStore("migration_journal").put({id:"local-state:linguaflow:saved-sentences",status:"complete"});
      tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
    });db.close();
    localStorage.setItem("linguaflow:lessons",JSON.stringify([existingLesson]));
    localStorage.setItem("linguaflow:saved-sentences",JSON.stringify([oldAnswer]));
    localStorage.removeItem("linguaflow:saved-sentences:pending");
  },{oldAnswer,existingLesson,cues:incoming.cues});
  await page.reload();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem("linguaflow:saved-sentences")||"[]").some(a=>a.id==="existing-answer"));
  // Inject exactly one failed write to the selected store. The marker lives
  // only in test JS and is reset by reload, not in the application data.
  await page.evaluate(({mode,id,answerId})=>{
    window.__backupFaults=0;
    if(mode==="mirror"){
      const original=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(value,...rest){
        if(!window.__backupFaults&&this.name==="saved_sentences"&&value?.id===answerId){
          window.__backupFaults++;throw new DOMException("Injected mirror failure","QuotaExceededError");
        }
        return original.call(this,value,...rest);
      };
    }else{
      const original=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){
        const match=mode==="lesson" ? key==="linguaflow:lessons"&&value.includes(id)
          : key==="linguaflow:saved-sentences"&&value.includes(answerId);
        if(!window.__backupFaults&&match){window.__backupFaults++;throw new DOMException("Injected local write failure","QuotaExceededError");}
        return original.call(this,key,value);
      };
    }
  },{mode,id:incoming.lesson.id,answerId:answer.id});
  const input={name:"fault-backup.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(filePayload))};
  page.once("dialog",d=>d.accept());
  await page.getByLabel("Import data").setInputFiles(input);
  await page.getByRole("alert").filter({hasText:"Import not complete."}).waitFor();
  assert.equal(await page.getByText("Import complete.",{exact:false}).count(),0);
  assert.equal(await page.evaluate(()=>window.__backupFaults),1);
  const failed=await readStorage(page,incoming.lesson.id);
  assert.deepEqual(failed.localAnswers.map(a=>a.id),[oldAnswer.id]);
  assert.deepEqual(failed.answers,[{id:oldAnswer.id,translation:oldAnswer.translation}]);
  assert.equal(failed.pending,null);
  assert.deepEqual(failed.runtime.cues,incoming.cues);
  assert.deepEqual(failed.runtime.marker,incoming.lesson);
  assert.equal(failed.lessons.filter(l=>l.id===incoming.lesson.id).length,mode==="lesson"?0:1);
  assert.deepEqual(failed.existing,{text:"existing-media",cues:incoming.cues});
  assert.deepEqual(failed.orphan,{text:"orphan-media",cues:incoming.cues});
  // Recovery must survive a full reload, not rely on an in-memory retry token.
  await page.reload();
  await page.getByLabel("Import data").waitFor();
  page.once("dialog",d=>d.accept());
  await page.getByLabel("Import data").setInputFiles(input);
  await page.getByText("Import complete.",{exact:false}).waitFor();
  await page.reload();
  const result=await readStorage(page,incoming.lesson.id);
  assert.equal(result.lessons.filter(l=>l.id===incoming.lesson.id).length,1);
  assert.equal(result.lessons.filter(l=>l.id===existingLesson.id).length,1);
  assert.equal(result.lessons.filter(l=>l.id===orphanLesson.id).length,0);
  assert.deepEqual(result.existing,failed.existing);
  assert.deepEqual(result.orphan,failed.orphan);
  assert(result.localAnswers.some(a=>a.id===answer.id&&a.translation===answer.translation));
  assert(result.answers.some(a=>a.id===answer.id&&a.translation===answer.translation));
  assert.equal(result.pending,null);
  await page.goto(base+"/learn/"+incoming.lesson.id);
  await page.locator("button.transcript-item").first().click();
  const edit=page.getByRole("region",{name:"Lưu bản dịch để ôn tập"});
  assert.equal(await edit.getByRole("textbox",{name:"Bản dịch bạn muốn lưu"}).inputValue(),reference);
  assert.equal(await page.locator("button.transcript-item").count(),incoming.cues.length);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log("STORAGE_FAILURE_RECOVERY "+mode+": original data survives failure, exact transcript retries once, imported answer durable in localStorage/IDB, orphan and local media untouched.");
  await page.close();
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
    if(width===390) for(const mode of ["lesson","saved-sentences","mirror"]) await exerciseFailure(options,payload,mode);
    await source.close();await target.close();
  }
} finally {await browser.close();}
