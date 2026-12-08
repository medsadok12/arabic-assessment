// Prepare reviewed split narration and actual word caches; never edits story rows.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {readAlongWords} from '../lib/story-read-along.js';
import {deriveSamiSearchAudio} from './sami-search-audio.mjs';
const directory=new URL('../content/stories/where-is-the-red-ball/tree-split-20261208/',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',directory),'utf8'));
const assert=(condition,message)=>{if(!condition)throw Error(message);};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const id='2eddc112-d20f-4182-95cb-7eaecd719860';
assert(manifest.storyId===id && manifest.pages===12 && manifest.assets.length===2 && manifest.independentObjects===173,'Unexpected search split manifest');
const assets=[];
for(const [index,page] of manifest.assets.entries()){
  assert(page.pageNumber===index+6 && page.alignment.words===[5,6][index],'Unexpected sentence order');
  const timings=JSON.parse(await readFile(new URL(page.alignment.file,directory),'utf8')).timings;
  const words=readAlongWords(page.text).map(word=>word.text);
  assert(words.length===[5,6][index] && timings.length===words.length && timings.every((word,i)=>word.index===i
    && word.start>=0 && word.end>word.start && word.end<=page.seconds && (!i || word.start>=timings[i-1].end)),'Missing observed word timings');
  assert(page.alignment.path===`stories/read-along/timings/v1/${hash(JSON.stringify([page.audio.url,words]))}.json`,'Narration and word cache differ');
  for(const asset of [page.audio,page.alignment]){
    assert(/^(chair|tree)(-timings)?\.(wav|json)$/.test(asset.file),'Unexpected local audio file');
    assert(asset.path.startsWith(`stories/audio/${id}-search-`) || /^stories\/read-along\/timings\/v1\/[a-f0-9]{64}\.json$/.test(asset.path),'Unexpected storage destination');
    if(asset.contentType==='audio/wav'){
      assert(asset.derived===true && manifest.source.audioStoredInGit===false && /^[a-f0-9]{64}$/.test(asset.sha256),'Audio must be derived directly into the approved site storage');
      assets.push({...asset});
    }else{
      const bytes=await readFile(new URL(asset.file,directory));assert(hash(bytes)===asset.sha256,'Reviewed media changed');assets.push({...asset,bytes});
    }
  }
}
for(const sprite of Object.values(manifest.sprites)){
  assert(/^[a-z-]+\.webp$/.test(sprite.file),'Unexpected public sprite');
  const bytes=await readFile(new URL('../public/story-vocabulary/sami-tree-split-20261208/'+sprite.file,import.meta.url));
  assert(hash(bytes)===sprite.sha256,'Reviewed illustration changed');
}
if(!process.argv.includes('--publish')){
  console.log(JSON.stringify({samiTreeSplitMedia:'validated',pages:2,words:11,independentSceneObjects:13,assets:4,noDatabaseMutation:true}));process.exit(0);
}
const base=String(process.env.NEXT_PUBLIC_SUPABASE_URL||'').replace(/\/+$/,'');
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
assert(process.env.VERCEL_ENV==='production' && base==='https://uqspozzkzyytwwidojxv.supabase.co' && key,'Missing production media configuration');
async function present(path){
  const result=await fetch(`${base}/storage/v1/object/public/media/${path}`,{signal:AbortSignal.timeout(20000),cache:'no-store'});
  if(result.ok)return result;if([400,404].includes(result.status))return null;throw Error(`Search media lookup failed (${result.status})`);
}
let derived=null;
async function payload(asset){
  if(asset.bytes)return asset.bytes;
  if(!derived){
    assert(manifest.source.audioUrl.startsWith(base+'/storage/v1/object/public/media/stories/audio/'),'Unexpected source narration location');
    const response=await fetch(manifest.source.audioUrl,{signal:AbortSignal.timeout(20000),redirect:'error'});
    assert(response.ok,'Original public narration unavailable');const bytes=Buffer.from(await response.arrayBuffer());
    assert(hash(bytes)===manifest.source.originalMp3Sha256,'Original narration changed');derived=await deriveSamiSearchAudio(bytes);
    assert(hash(derived.source)===manifest.source.originalPcmSha256,'Canonical source decoder differs');
  }
  const bytes=derived.parts[asset.file==='chair.wav'?0:1];assert(hash(bytes)===asset.sha256,'Derived narration differs from reviewed samples');return bytes;
}
for(const asset of assets){
  let result=await present(asset.path);
  if(!result){const upload=await fetch(`${base}/storage/v1/object/media/${asset.path}`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,
    'Content-Type':asset.contentType,'cache-control':'31536000','x-upsert':'false'},body:await payload(asset),signal:AbortSignal.timeout(30000)});
    assert(upload.ok || upload.status===409,`Search media upload failed (${upload.status})`);result=await present(asset.path);}
  assert(result && result.headers.get('content-type')?.split(';')[0]===asset.contentType,'Unexpected stored media type');
  assert(hash(Buffer.from(await result.arrayBuffer()))===asset.sha256,'Stored media differs from reviewed bytes');
  console.log(JSON.stringify({samiTreeSplitAsset:asset.file,verified:true}));
}
console.log(JSON.stringify({samiTreeSplitMedia:'published-and-verified',pages:2,words:11,storyRowModified:false}));
