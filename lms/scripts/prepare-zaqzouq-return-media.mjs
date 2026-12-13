// Derive two reviewed parts of the original recording and publish real offsets.
// This script uploads immutable media only; it never changes a story row.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {readAlongWords} from '../lib/story-read-along.js';
import {deriveZaqzouqReturnAudio} from './zaqzouq-return-audio.mjs';
import {ZAQZOUQ_RETURN_ID,ZAQZOUQ_RETURN_TEXTS,ZAQZOUQ_RETURN_ASSETS} from './zaqzouq-return-split.mjs';
const directory=new URL('../content/stories/zaqzouq/return-split-20261213/',import.meta.url);
const manifestBytes=await readFile(new URL('manifest.json',directory));
const manifest=JSON.parse(manifestBytes);
const assert=(condition,message)=>{if(!condition)throw Error(message);};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
assert(manifest.storyId===ZAQZOUQ_RETURN_ID && manifest.pages===7 && manifest.independentObjects===67 && manifest.assets.length===2,'Unexpected final-page split manifest');
assert(manifest.source.audioStoredInGit===false && manifest.source.review?.readyForPublication===true,'Original-audio split review is incomplete');
const assets=[];
for(const [index,page] of manifest.assets.entries()){
  const words=readAlongWords(page.text).map(word=>word.text);
  assert(page.pageNumber===index+6 && page.text===ZAQZOUQ_RETURN_TEXTS[index] && words.length===[9,11][index],'Unexpected split sentence order');
  const timings=JSON.parse(await readFile(new URL(page.alignment.file,directory),'utf8')).timings;
  assert(timings.length===words.length && timings.every((word,i)=>word.index===i && Number.isFinite(word.start) && Number.isFinite(word.end)
    && word.start>=0 && word.end>word.start && word.end<=page.seconds+.01 && (!i || word.start>=timings[i-1].start)),'Missing observed split word offsets');
  assert(page.alignment.path===`stories/read-along/timings/v1/${hash(JSON.stringify([page.audio.url,words]))}.json`,'Split source and timing key differ');
  assert(page.audio.derived===true && /^[a-f0-9]{64}$/.test(page.audio.sha256)
    && page.audio.path.startsWith('stories/audio/zaqzouq-return-20261213/'),'Audio must be derived directly into site storage');
  assets.push({...page.audio,index});
  const timingBytes=await readFile(new URL(page.alignment.file,directory));
  assert(hash(timingBytes)===page.alignment.sha256,'Reviewed word offsets changed');
  assets.push({...page.alignment,bytes:timingBytes});
}
assert(manifest.scene?.imageUrl?.startsWith(ZAQZOUQ_RETURN_ASSETS) && manifest.scene.assets?.length===3,'Expected revised scene and two character poses');
for(const sprite of manifest.scene.assets){
  assert(sprite.url.startsWith(ZAQZOUQ_RETURN_ASSETS) && sprite.url.endsWith('.webp'),'Unexpected scene asset');
  const bytes=await readFile(new URL(`../public${sprite.url}`,import.meta.url));
  assert(hash(bytes)===sprite.sha256,'Reviewed scene illustration changed');
}
if(!process.argv.includes('--publish')){
  console.log(JSON.stringify({zaqzouqReturnMedia:'validated',pages:2,words:20,independentSceneObjects:10,assets:4,storyRowsModified:false}));process.exit(0);
}
const base=String(process.env.NEXT_PUBLIC_SUPABASE_URL||'').replace(/\/+$/,'');
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
assert(process.env.VERCEL_ENV==='production' && base==='https://uqspozzkzyytwwidojxv.supabase.co' && key,'Missing production media configuration');
const publicUrl=path=>`${base}/storage/v1/object/public/media/${path}`;
async function present(path){
  const response=await fetch(publicUrl(path),{signal:AbortSignal.timeout(20000),cache:'no-store'});
  if(response.ok)return response;if([400,404].includes(response.status))return null;throw Error(`Zaqzouq media lookup failed (${response.status})`);
}
let derived=null;
async function payload(asset){
  if(asset.bytes)return asset.bytes;
  if(!derived){
    assert(manifest.source.audioUrl.startsWith(base+'/storage/v1/object/public/media/stories/audio/'),'Unexpected teacher narration origin');
    const response=await fetch(manifest.source.audioUrl,{signal:AbortSignal.timeout(20000),redirect:'error'});
    assert(response.ok,'Original final-page narration unavailable');
    const bytes=Buffer.from(await response.arrayBuffer());
    assert(hash(bytes)===manifest.source.originalMp3Sha256,'Original teacher narration changed');
    derived=await deriveZaqzouqReturnAudio(bytes);
    assert(hash(derived.source)===manifest.source.originalPcmSha256,'Canonical original audio decoder differs');
  }
  const bytes=derived.parts[asset.index];
  assert(hash(bytes)===asset.sha256,'Derived split differs from reviewed waveform');
  return bytes;
}
async function upload(path,bytes,type){
  let response=await present(path);
  if(!response){
    const saved=await fetch(`${base}/storage/v1/object/media/${path}`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,
      'Content-Type':type,'cache-control':'31536000','x-upsert':'false'},body:bytes,signal:AbortSignal.timeout(30000)});
    assert(saved.ok || saved.status===409,`Zaqzouq media upload failed (${saved.status})`);response=await present(path);
  }
  assert(response && response.headers.get('content-type')?.split(';')[0]===type,'Unexpected stored split media type');
  assert(hash(Buffer.from(await response.arrayBuffer()))===hash(bytes),'Stored split media differs from reviewed bytes');
}
for(const asset of assets){
  const bytes=await payload(asset);
  await upload(asset.path,bytes,asset.contentType);
}
const marker={complete:true,version:'zaqzouq-return-20261213',storyId:manifest.storyId,pages:7,manifestSha256:hash(manifestBytes),
  assets:manifest.assets,scene:manifest.scene,source:manifest.source,storyRowsModified:false};
const markerPath=`stories/imports/zaqzouq-return-20261213-media-${hash(manifestBytes).slice(0,16)}.json`;
await upload(markerPath,Buffer.from(JSON.stringify(marker)),'application/json');
console.log(JSON.stringify({zaqzouqReturnMedia:'published-and-verified',pages:2,words:20,marker:publicUrl(markerPath),storyRowsModified:false}));
