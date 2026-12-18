// Local CPU inference only. Source audio is original synthetic speech and an
// official publisher-hosted NASA video already in the curated catalog.
import { pipeline } from '@huggingface/transformers';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseSubtitleText } from '../src/lib/media/subtitles.ts';
const dir = mkdtempSync(join(tmpdir(),'linguaflow-asr-'));
const samples = [
  ['telescope','The telescope uses a mirror.'],
  ['train','The train leaves at seven fifteen, not seven fifty.'],
  ['negation','The server does not store passwords.'],
  ['quantity','The package weighs two point five kilograms.'],
  ['context','The firewall blocks unauthorized network traffic.'],
];
function pcm(file, options=[]) {
  const bytes = execFileSync('ffmpeg',['-v','error',...options,'-i',file,'-f','f32le','-ar','16000','-ac','1','pipe:1'],{maxBuffer:32000000});
  return Float32Array.from(new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4));
}
function words(text) {
  return text.toLowerCase().replace(/\b7:15\b/g,'seven fifteen').replace(/\b7:50\b/g,'seven fifty').replace(/\b2\.5\b/g,'two point five').replace(/[^\p{L}\p{N}']+/gu,' ').trim().split(/\s+/).filter(Boolean);
}
function edits(a,b) {
  let prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++) {
    const next=[i];
    for(let j=1;j<=b.length;j++) next[j]=Math.min(prev[j]+1,next[j-1]+1,prev[j-1]+Number(a[i-1]!==b[j-1]));
    prev=next;
  }
  return prev[b.length];
}
try {
  const inputs = samples.map(([id,reference])=>{
    const file=join(dir,id+'.wav');
    execFileSync('espeak',['-s','150','-w',file,reference]);
    return {id,reference,audio:pcm(file)};
  });
  const root='https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a014300/a014383/';
  const clip=join(dir,'nasa.webm');
  execFileSync('curl',['-fsSL','--max-time','60','--max-filesize','40000000',root+'14383_LunarDiscoveriesLRO_YouTubeHD.webm','-o',clip]);
  const captionResponse=await fetch(root+'LRODiscoveries_CAPTIONS-en_US.vtt');
  if(!captionResponse.ok) throw Error('NASA captions HTTP '+captionResponse.status);
  const {cues}=parseSubtitleText(await captionResponse.text(),'vtt');
  const start=cues.findIndex(x=>!/[\[\](<>]/.test(x.text) && x.text.trim().split(/\s+/).length>3);
  if(start<0) throw Error('no spoken NASA cues');
  const chosen=cues.slice(start,start+3);
  const time=chosen[0].startMs/1000, duration=(chosen.at(-1).endMs-chosen[0].startMs)/1000;
  // Trim decoded audio exactly to the official caption range.
  const audio=pcm(clip,['-ss',String(time)]).slice(0,Math.round(duration*16000));
  inputs.push({id:'nasa-live',reference:chosen.map(c=>c.normalizedText).join(' '),audio});
  writeFileSync(join(dir,'reference.txt'),inputs.at(-1).reference);
  console.log('NASA live clip',time,duration,'seconds; samples',inputs.length);
  for(const model of ['Xenova/whisper-tiny','Xenova/whisper-tiny.en','Xenova/whisper-base.en']) {
    const initialized=performance.now();
    const transcribe=await pipeline('automatic-speech-recognition',model,{dtype:'q8',device:'cpu'});
    console.log('MODEL',model,'init ms',Math.round(performance.now()-initialized));
    let total=0,count=0;
    for(const {id,reference,audio} of inputs) {
      const started=performance.now();
      const output=await transcribe(audio,{return_timestamps:true,chunk_length_s:30,stride_length_s:5,...(model.endsWith('.en')?{}:{language:'en',task:'transcribe'})});
      const ref=words(reference), hyp=words(output.text||'');
      const errors=edits(ref,hyp);
      total+=errors; count+=ref.length;
      console.log('ASR_RESULT',JSON.stringify({model,id,reference,actual:output.text,errors,words:ref.length,ms:Math.round(performance.now()-started),chunks:output.chunks}));
    }
    console.log('ASR_TOTAL',JSON.stringify({model,errors:total,words:count,wer:total/count}));
    await transcribe.dispose();
  }
} finally {rmSync(dir,{recursive:true,force:true});}
