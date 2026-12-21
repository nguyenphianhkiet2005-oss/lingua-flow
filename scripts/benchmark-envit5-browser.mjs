// Isolated browser research, not a deployable route. Only authored text passed in-browser.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { build } from 'esbuild';
import { resolve, basename, extname } from 'node:path';
import { chromium } from 'playwright';
import { cases, record } from './benchmark-envit5-heldout.mjs';
const dist=resolve('node_modules/onnxruntime-web/dist');
const files=await readdir(dist);
const bundle='model-research.js';
const built=await build({stdin:{contents:"export { pipeline, env } from '@huggingface/transformers';",resolveDir:process.cwd()},bundle:true,platform:'browser',format:'esm',write:false});
const code=built.outputFiles[0].contents;
const contentTypes={'.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.map':'application/json'};
const server=createServer(async(req,res)=>{
 try{
  if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Model research only</title>');return;}
  if(req.url==='/'+bundle){res.setHeader('Content-Type','text/javascript');res.end(code);return;}
  const name=basename(new URL(req.url,'http://localhost').pathname);
  if(!files.includes(name)){res.writeHead(404).end();return;}
  res.setHeader('Content-Type',contentTypes[extname(name)]??'application/octet-stream');
  res.end(await readFile(resolve(dist,name)));
 }catch{res.writeHead(500).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const externalPosts=[];
 page.on('request',r=>{if(r.method()==='POST'&&!r.url().startsWith('http://127.0.0.1:'))externalPosts.push(r.url());});
 page.on('console',m=>console.log('BROWSER',m.text()));
 await page.goto('http://127.0.0.1:'+server.address().port+'/');
 const result=await page.evaluate(async({bundle,cases})=>{
  const {pipeline,env}=await import('/'+bundle);
  env.allowLocalModels=false;
  env.useBrowserCache=true;
  env.backends.onnx.wasm.numThreads=1;
  env.backends.onnx.wasm.wasmPaths=location.origin+'/ort/';
  const id='huuquyet/envit5-translation';
  const files=new Map();
  const start=performance.now();
  const model=await pipeline('text2text-generation',id,{dtype:'q8',device:'wasm',progress_callback:p=>{
   if(p.file&&Number.isFinite(p.loaded))files.set(p.file,{loaded:p.loaded,total:p.total??null});
  }});
  const initMs=performance.now()-start;
  const rows=[];
  try{
   for(const row of cases){
    const t=performance.now(),[out]=await model('en: '+row[1],{max_new_tokens:128});
    rows.push({raw:out.generated_text??'',ms:performance.now()-t});
   }
   const cache=await navigator.storage.estimate();
   return {rows,initMs,files:[...files.entries()],storageUsage:cache.usage??null,jsHeap:performance.memory?.usedJSHeapSize??null};
  }finally{await model.dispose();}
 },{bundle,cases});
 assert.equal(externalPosts.length,0);
 for(let i=0;i<cases.length;i++)console.log('HOLDOUT '+JSON.stringify(record('huuquyet/envit5-translation','browser-wasm',cases[i],result.rows[i].raw,result.rows[i].ms)));
 console.log('BROWSER_RESOURCES '+JSON.stringify({...result,rows:undefined,externalPosts:externalPosts.length,warning:'JS heap excludes WASM/native; storage estimate is browser-wide for this origin, not peak memory.'}));
}finally{await browser.close();await new Promise(r=>server.close(r));}
