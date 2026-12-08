// Uploads the corrected final recording and actual word offsets; no story mutation.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { basename } from 'node:path';
import { alignReadAlongWords, readAlongWords } from '../lib/story-read-along.js';
import { decodeReadAlongAudio, transcribeShortReadAlong } from '../lib/story-read-along-short.js';
import { completeMaryamTimings } from './import-story-maryam-hat.mjs';
import { MARYAM_FINAL_SLUG, MARYAM_FINAL_TEXT, MARYAM_FINAL_AUDIO } from './maryam-final-phrase-correction.mjs';
const assert=(condition,message)=>{if(!condition)throw Error(message);};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const bytes=await readFile(new URL(`../public${MARYAM_FINAL_AUDIO}`,import.meta.url));
assert(bytes.length>1000 && bytes.length<1_000_000,'Invalid corrected recording');
const decoded=await decodeReadAlongAudio(bytes,'audio/mpeg');
const duration=decoded.channelData[0].length/decoded.sampleRate;
const words=readAlongWords(MARYAM_FINAL_TEXT);
assert(words.length===5 && duration>.5 && duration<29,'Unexpected corrected narration');
const sha256=hash(bytes),name=basename(MARYAM_FINAL_AUDIO).replace(/\.mp3$/,`-${sha256.slice(0,16)}.mp3`);
const path=`stories/audio/${MARYAM_FINAL_SLUG}/${name}`;
if(!process.argv.includes('--publish')) {
  console.log(JSON.stringify({maryamFinalPhraseMedia:'validated',page:7,words:5,seconds:duration,sha256,noDatabaseMutation:true}));
  process.exit(0);
}
assert(process.env.VERCEL_ENV==='production','Corrected narration publishing requires production');
const base=String(process.env.NEXT_PUBLIC_SUPABASE_URL||'').replace(/\/+$/,'');
const key=process.env.SUPABASE_SERVICE_ROLE_KEY,speechKey=process.env.AZURE_SPEECH_KEY?.trim();
const region=(process.env.AZURE_SPEECH_REGION||'eastus').trim().toLowerCase();
assert(base==='https://uqspozzkzyytwwidojxv.supabase.co' && key && speechKey && /^[a-z0-9]+$/.test(region),'Missing corrected narration configuration');
const publicUrl=path=>`${base}/storage/v1/object/public/media/${path}`;
async function present(path) {
  const response=await fetch(publicUrl(path),{cache:'no-store',signal:AbortSignal.timeout(20_000)});
  if(response.ok)return response;
  if([400,404].includes(response.status))return null;
  throw Error(`Corrected narration lookup failed (${response.status})`);
}
async function upload(path,body,type) {
  const data=Buffer.isBuffer(body)?body:Buffer.from(body);
  let response=await present(path);
  if(!response) {
    const saved=await fetch(`${base}/storage/v1/object/media/${path}`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':type,'cache-control':'31536000','x-upsert':'false'},body:data,signal:AbortSignal.timeout(30_000)});
    assert(saved.ok || saved.status===409,`Corrected narration upload failed (${saved.status})`);
    response=await present(path);
  }
  assert(response && response.headers.get('content-type')?.split(';')[0]===type,'Corrected narration unavailable or wrong type');
  assert(hash(Buffer.from(await response.arrayBuffer()))===hash(data),'Stored corrected media differs from reviewed bytes');
  return publicUrl(path);
}
const source=await upload(path,bytes,'audio/mpeg');
const cacheKey=hash(JSON.stringify([source,words.map(word=>word.text)]));
const cachePath=`stories/read-along/timings/v1/${cacheKey}.json`;
const cached=await present(cachePath);
let timings=cached?(await cached.json()).timings:null;
if(!cached) {
  const result=await transcribeShortReadAlong({bytes,type:'audio/mpeg',text:MARYAM_FINAL_TEXT,key:speechKey,region});
  timings=alignReadAlongWords(`<p>${MARYAM_FINAL_TEXT}</p>`,result);
  assert(completeMaryamTimings(timings,words.length,duration),'Corrected narration word alignment incomplete');
  await upload(cachePath,JSON.stringify({timings}),'application/json');
}
assert(completeMaryamTimings(timings,words.length,duration),'Stored corrected word alignment incomplete');
const marker={complete:true,slug:MARYAM_FINAL_SLUG,version:'final-phrase-v4',page:7,text:MARYAM_FINAL_TEXT,textSha256:hash(MARYAM_FINAL_TEXT),
  audio:{local:MARYAM_FINAL_AUDIO,path,publicUrl:source,sha256,bytes:bytes.length,seconds:duration},
  alignment:{words:words.length,alignedWords:timings.length,cache:publicUrl(cachePath)},storyRowModified:false};
const markerPath='stories/imports/maryam-final-phrase-v4-media.json';
await upload(markerPath,JSON.stringify(marker),'application/json');
console.log(JSON.stringify({maryamFinalPhraseMedia:'published-and-verified',page:7,words:5,alignedWords:timings.length,source,marker:publicUrl(markerPath),storyRowModified:false}));
