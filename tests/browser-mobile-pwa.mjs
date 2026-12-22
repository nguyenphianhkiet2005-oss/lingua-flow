// Mobile browser emulation, not hardware/installed PWA. Locally generated speech + authored SRT.
import assert from "node:assert/strict";
import { chromium, webkit, devices } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const base = process.env.LINGUAFLOW_TEST_URL || "http://localhost:3000";
const engine = process.argv[2] || "chromium";
const browser = await (engine === "webkit" ? webkit : chromium).launch({headless:true});
const dir = mkdtempSync(join(tmpdir(),"linguaflow-mobile-"));
const lines = ["The warning buzzer should not sound while the door is open.", "The technician arrived at 12:08 a.m., not 12:48 p.m."];
const refs = ["Còi cảnh báo không nên kêu khi cửa đang mở.", "Kỹ thuật viên đã đến lúc 00:08, không phải 12:48."];
function makeSpeech(line,index) {
  const path=join(dir,index+".wav");
  execFileSync("espeak",["-s","150","-w",path,line]);
  const wav=readFileSync(path);
  assert.equal(wav.readUInt16LE(22),1);
  assert.equal(wav.readUInt32LE(24),22050);
  assert.equal(wav.readUInt16LE(34),16);
  let offset=12;
  while(wav.toString("ascii",offset,offset+4)!=="data") offset+=8+wav.readUInt32LE(offset+4)+(wav.readUInt32LE(offset+4)%2);
  return wav.subarray(offset+8,offset+8+wav.readUInt32LE(offset+4));
}
const speech=lines.map(makeSpeech);
const gap=Buffer.alloc(22050);
const pcm=Buffer.concat(speech.flatMap(part=>[part,gap]));
const header=Buffer.alloc(44);
header.write("RIFF");header.writeUInt32LE(36+pcm.length,4);header.write("WAVEfmt ",8);header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(1,22);header.writeUInt32LE(22050,24);header.writeUInt32LE(44100,28);header.writeUInt16LE(2,32);header.writeUInt16LE(16,34);header.write("data",36);header.writeUInt32LE(pcm.length,40);
const wav=Buffer.concat([header,pcm]);
const bounds=[];let time=0;
for(const part of speech){const start=time;time+=Math.round(part.length/44.1);bounds.push([start,time]);time+=500;}
const stamp=ms=>"00:00:"+String(Math.floor(ms/1000)).padStart(2,"0")+","+String(ms%1000).padStart(3,"0");
const srt=Buffer.from(lines.map((line,i)=>(i+1)+"\n"+stamp(bounds[i][0])+" --> "+stamp(bounds[i][1])+"\n"+line).join("\n\n"));
const mediaPath=join(dir,"mobile-study.wav"), subtitlePath=join(dir,"mobile-study.srt");
writeFileSync(mediaPath,wav);writeFileSync(subtitlePath,srt);
async function noOverflow(page,label) {
  const geometry=await page.evaluate(()=>{
  const width=document.documentElement.clientWidth, visual=visualViewport?.width??innerWidth;
  const offenders=[...document.querySelectorAll("main *")].map(el=>({el,rect:el.getBoundingClientRect()})).filter(({rect})=>rect.width>0&&(rect.right>visual+2||rect.left< -2)).sort((a,b)=>b.rect.right-a.rect.right).slice(0,15).map(({el,rect})=>({tag:el.tagName,cls:typeof el.className==="string"?el.className:"",text:el.textContent?.trim().slice(0,65),right:rect.right,width:rect.width}));
  return {width,visual,inner:innerWidth,scroll:document.documentElement.scrollWidth,scale:visualViewport?.scale,offenders};
 });
 assert(geometry.scroll<=geometry.width+2&&(geometry.scale!==1||geometry.inner<=geometry.visual+2),label+" overflow "+JSON.stringify(geometry));
}
async function navCheck(page,mobile) {
  await noOverflow(page,"library");
  if(mobile){
    const nav=page.getByRole("navigation",{name:"Điều hướng học tập"});
    await nav.waitFor();
    for(const label of ["Học","Từ vựng","Ôn tập","Thêm"]){
      const item=nav.getByText(label,{exact:true});
      await item.waitFor();
      const box=await item.locator("..").boundingBox();
      assert(box.height>=44&&box.x>=0&&box.y>=0&&box.y+box.height<=(await page.evaluate(()=>innerHeight))+2,JSON.stringify({label,box}));
    }
    const more=nav.getByText("Thêm",{exact:true});
    await more.click();
    const settings=nav.getByRole("link",{name:"Settings",exact:true});
    await settings.waitFor();
    await settings.focus();await settings.press("Escape");
    assert.equal(await nav.locator("details").getAttribute("open"),null);
    await more.tap();await settings.tap();await page.waitForURL("**/settings");
    const learn=nav.getByRole("link",{name:"Học",exact:true});
    const hit=await learn.evaluate(el=>{
      const rect=el.getBoundingClientRect(), x=rect.x+rect.width/2,y=rect.y+rect.height/2;
      const pick=document.elementFromPoint(x,y);
      const info=e=>e&&({tag:e.tagName,cls:e.className,rect:e.getBoundingClientRect().toJSON(),z:getComputedStyle(e).zIndex,position:getComputedStyle(e).position,pointer:getComputedStyle(e).pointerEvents});
      return {target:info(el),nav:info(el.closest("aside")),main:info(document.querySelector(".product-main")),hit:info(pick),targetHit:el.contains(pick),stack:document.elementsFromPoint(x,y).slice(0,8).map(info),viewport:{width:innerWidth,height:innerHeight,scrollY,visual:visualViewport&&{width:visualViewport.width,height:visualViewport.height,offsetTop:visualViewport.offsetTop,scale:visualViewport.scale}}};
    });
    console.log("MOBILE_NAV_HIT "+JSON.stringify(hit));
    await noOverflow(page,"settings");
    assert(hit.nav.rect.bottom<=hit.viewport.visual.height+2,"bottom navigation must fit physical viewport");
    assert(hit.targetHit,"Visible navigation does not receive hit test on Settings");
    await learn.tap();await page.waitForURL("**/learn");
    assert.equal(await nav.getByRole("link",{name:"Học",exact:true}).getAttribute("aria-current"),"page");
    assert.equal(await nav.locator("details").getAttribute("open"),null);
    assert.equal(await page.locator(".learn-url-field input").evaluate(e=>getComputedStyle(e).fontSize),"16px");
  } else await page.getByRole("navigation",{name:"Application navigation"}).waitFor();
}
try {
 const profiles=engine==="webkit" ? [
  ["iPhone WebKit", {...devices["iPhone 13"],viewport:{width:390,height:844}},true],
  ["iPad portrait WebKit",{...devices["iPad Mini"],viewport:{width:820,height:1180}},false],
  ["iPad landscape WebKit",{...devices["iPad Mini"],viewport:{width:1180,height:820}},false],
 ] : [
  ["Android Chromium",{...devices["Pixel 5"],viewport:{width:360,height:800}},true],
  ["iPhone-sized Chromium",{...devices["Pixel 5"],viewport:{width:390,height:844}},true],
  ["iPad-sized portrait Chromium",{viewport:{width:820,height:1180},hasTouch:true},false],
  ["iPad-sized landscape Chromium",{viewport:{width:1180,height:820},hasTouch:true},false],
  ["Desktop Chromium",{viewport:{width:1440,height:900}},false],
 ];
 for(const [index,[name,profile,mobile]] of profiles.entries()){
  // Device descriptors' defaultBrowserType is not a browser context option.
  const {defaultBrowserType: _unused,...options}=profile;
  const page=await browser.newPage({...options,colorScheme:index%2?"light":"dark",reducedMotion:"reduce"});
  const manifest=await (await page.request.get(base+"/manifest.webmanifest")).json();
  assert.equal(manifest.start_url,"/learn");assert.equal(manifest.display,"standalone");assert.equal(manifest.scope,"/");
  for(const [path,size] of [["/icon",192],["/icon2",512],["/apple-icon",180]]){
    const res=await page.request.get(base+path);assert.equal(res.status(),200);assert.match(res.headers()["content-type"],/image\/png/);
    const png=await res.body();assert.equal(png.toString("hex",0,8),"89504e470d0a1a0a");assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);
  }
  assert(manifest.icons.some(i=>i.sizes==="192x192"));assert(manifest.icons.some(i=>i.sizes==="512x512"&&i.purpose.includes("maskable")));
  await page.goto(base+manifest.start_url);
  assert.match(await page.locator('meta[name="viewport"]').getAttribute("content"),/viewport-fit=cover/);
  assert(await page.locator('link[rel="apple-touch-icon"]').count());
  await navCheck(page,mobile);
  await page.getByLabel("Ngôn ngữ học",{exact:true}).selectOption("English");
  await page.getByLabel("Ngôn ngữ giải thích").selectOption("Vietnamese");
  // Existing lesson runtime path: actual audio decoding and authored captions.
  const picker=page.locator('input[type=file][accept^="video/"]').first();
  // Actual disk-backed files, not browser-injected byte buffers, match the local picker workflow.
  const mediaFile=mediaPath;
  const importMessages=[];
  page.on("console", message => { if (/^(Local media import failure|Local lesson import failed|Subtitle import failure)/.test(message.text())) { importMessages.push(message.text()); console.log(message.text()); } });
  if(index===0){
    const before=await page.evaluate(()=>localStorage.getItem("linguaflow:lessons"));
    await page.evaluate(()=>{
      const original=IDBObjectStore.prototype.put; let failures=2;
      window.__lfMediaPutFailures=0;
      IDBObjectStore.prototype.put=function(record,...args){
        if(this.name==="media_assets"&&record?.kind==="lesson-runtime"&&record?.fileName==="mobile-study.wav"&&failures>0){
          failures--; window.__lfMediaPutFailures++; if(!failures) IDBObjectStore.prototype.put=original;
          throw new DOMException("Injected test storage failure","QuotaExceededError");
        }
        return original.call(this,record,...args);
      };
    });
    await picker.setInputFiles(mediaFile);
    await page.getByRole("alert").filter({hasText:"Bài chưa được tạo"}).waitFor();
    assert.equal(await page.evaluate(()=>window.__lfMediaPutFailures),2,"both intended writes must have been attempted");
    assert.equal(new URL(page.url()).pathname,"/learn");
    assert.equal(await page.evaluate(()=>localStorage.getItem("linguaflow:lessons")),before);
    await page.waitForFunction(()=>{const input=document.querySelector('input[type=file][accept^="video/"]');return input&&!input.disabled&&!input.value;});
  }
  if(engine==="chromium" && index===1){
    // Independently force one Blob-write failure; the actual byte fallback must commit.
    await page.evaluate(()=>{
      const original=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(record,...args){
        if(this.name==="media_assets"&&record?.kind==="lesson-runtime"&&record?.fileName==="mobile-study.wav"&&record.blob instanceof Blob){
          IDBObjectStore.prototype.put=original;
          throw new DOMException("Injected Blob-only failure","UnknownError");
        }
        return original.call(this,record,...args);
      };
    });
  }
  await picker.setInputFiles(mediaFile);
  try { await page.waitForURL("**/learn/lesson-*"); } catch(error) {
    console.log("MEDIA_OPEN_DIAGNOSTIC", JSON.stringify({name,importMessages,state:await page.evaluate(()=>({url:location.pathname,alerts:[...document.querySelectorAll('[role="alert"]')].map(el=>el.textContent),picker:[...document.querySelectorAll('input[type=file][accept^="video/"]')].map(el=>({disabled:el.disabled,files:el.files?.length})),injected:window.__lfMediaPutFailures,body:document.body.innerText.slice(0,1600)}))}));
    throw error;
  }
  const persistedMedia=await page.evaluate(async()=>{
    const id=location.pathname.split("/").pop();
    const record=await new Promise((resolve,reject)=>{
      const request=indexedDB.open("linguaflow",2);
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{const db=request.result;const tx=db.transaction("media_assets");const get=tx.objectStore("media_assets").get("lesson-runtime:"+id);get.onsuccess=()=>resolve(get.result);get.onerror=()=>reject(get.error);tx.oncomplete=()=>db.close();};
    });
    return {indexed:JSON.parse(localStorage.getItem("linguaflow:lessons")||"[]").filter(item=>item.id===id).length,size:record?.blob?.size??record?.blobBytes?.byteLength,encoding:record?.blobBytes instanceof ArrayBuffer?"bytes":"blob"};
  });
  assert.equal(persistedMedia.indexed,1);assert.equal(persistedMedia.size,wav.length);
  if(engine==="chromium" && index===1) assert.equal(persistedMedia.encoding,"bytes");
  console.log("MEDIA_DURABLE_ENCODING",name,persistedMedia.encoding);
  const media=page.locator("video.imported-video");await media.waitFor();
  assert.equal(await media.evaluate(v=>v.playsInline),true);
  await page.waitForFunction(()=>document.querySelector("video")?.readyState>=1,null,{timeout:20000});
  await page.locator('input[type=file][accept=".srt,.vtt,text/vtt,application/x-subrip"]').first().setInputFiles(subtitlePath);
  try { await page.getByText("Đã lưu phụ đề trên thiết bị.",{exact:true}).waitFor(); } catch(error) {
    console.log("IMPORT_DIAGNOSTIC",await page.evaluate(()=>({alerts:[...document.querySelectorAll('[role="alert"]')].map(el=>el.textContent),body:document.body.innerText.slice(0,2200)}))); throw error;
  }
  const rows=page.locator("button.transcript-item");await rows.nth(1).getByText(refs[1],{exact:false}).waitFor();
  await rows.nth(1).click();
  await page.waitForFunction(start=>document.querySelector("video")?.currentTime>=start-.1,bounds[1][0]/1000);
  await media.evaluate(v=>v.pause());
  const actual=await media.evaluate(v=>({time:v.currentTime,duration:v.duration}));assert(actual.time>=bounds[1][0]/1000-.1);
  const lessonUrl=page.url();
  await page.reload();
  try { await rows.nth(1).getByText(refs[1],{exact:false}).waitFor(); } catch(error) {
    console.log("RELOAD_DIAGNOSTIC",await page.evaluate(async()=>{const id=location.pathname.split("/").pop(); const state=await new Promise(resolve=>{const req=indexedDB.open("linguaflow",2);req.onerror=()=>resolve({error:String(req.error)});req.onsuccess=()=>{const db=req.result;const get=db.transaction("media_assets").objectStore("media_assets").get("lesson-runtime:"+id);get.onsuccess=()=>{const v=get.result;resolve({cues:v?.cues?.length,blob:v?.blob?.size??v?.blobBytes?.byteLength,fileName:v?.fileName});db.close()};get.onerror=()=>resolve({error:String(get.error)})}});return {state,text:document.body.innerText.slice(0,1600)}})); throw error;
  }
  await media.waitFor();assert.equal(await media.evaluate(v=>v.playsInline),true);
  await noOverflow(page,"lesson");
  // Reopen via local library rather than re-importing.
  await page.goto(base+manifest.start_url);await page.goto(lessonUrl);
  await rows.nth(1).waitFor();
  console.log("MOBILE PWA "+JSON.stringify({name,viewport:options.viewport,actual,lessonReloaded:true,manifest:true,inline:true}));
  await page.close();
 }
} finally { await browser.close();rmSync(dir,{recursive:true,force:true}); }
