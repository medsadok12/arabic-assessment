// Verify all uploaded assets and emit a guarded exact-row update. No DB writes.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {readAlongWords} from '../lib/story-read-along.js';
import {splitZaqzouqReturn,zaqzouqReturnMD5,zaqzouqReturnSQL} from './zaqzouq-return-split.mjs';
const assert=(condition,message)=>{if(!condition)throw Error(message);};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const argument=name=>{const index=process.argv.indexOf(name);assert(index>=0 && process.argv[index+1],`Missing ${name}`);return process.argv[index+1];};
const directory=new URL('../content/stories/zaqzouq/return-split-20261213/',import.meta.url);
const bytes=await readFile(new URL('manifest.json',directory));
const manifest=JSON.parse(bytes),snapshot=argument('--before'),markerUrl=argument('--marker'),output=resolve(argument('--out'));
const origin='https://uqspozzkzyytwwidojxv.supabase.co/storage/v1/object/public/media/';
const expectedMarker=`${origin}stories/imports/zaqzouq-return-20261213-media-${hash(bytes).slice(0,16)}.json`;
assert(markerUrl===expectedMarker,'Unexpected split marker');
async function fetchBytes(url,type){
  const response=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
  assert(response.ok,`Split asset unavailable (${response.status})`);
  if(type)assert(response.headers.get('content-type')?.split(';')[0]===type,'Wrong published split media type');
  return Buffer.from(await response.arrayBuffer());
}
const marker=JSON.parse((await fetchBytes(markerUrl,'application/json')).toString('utf8'));
assert(marker.complete===true && marker.version==='zaqzouq-return-20261213' && marker.pages===7 && marker.storyRowsModified===false
  && marker.manifestSha256===hash(bytes) && JSON.stringify(marker.assets)===JSON.stringify(manifest.assets)
  && JSON.stringify(marker.scene)===JSON.stringify(manifest.scene) && JSON.stringify(marker.source)===JSON.stringify(manifest.source),'Split media preparation differs from review');
for(const page of manifest.assets){
  const audio=await fetchBytes(page.audio.url,page.audio.contentType);
  assert(hash(audio)===page.audio.sha256,'Published split narration differs from original waveform');
  const words=readAlongWords(page.text).map(word=>word.text);
  assert(page.alignment.path===`stories/read-along/timings/v1/${hash(JSON.stringify([page.audio.url,words]))}.json`,'Split timing key differs');
  const timing=await fetchBytes(origin+page.alignment.path,'application/json');
  assert(hash(timing)===page.alignment.sha256,'Published real word offsets differ');
  const cached=JSON.parse(timing).timings;
  assert(cached.length===words.length && cached.every((item,i)=>item.index===i && Number.isFinite(item.start) && Number.isFinite(item.end)
    && item.start>=0 && item.end>item.start && item.end<=page.seconds+.01 && (!i || item.start>=cached[i-1].start)),'Incomplete split read-along timings');
}
for(const sprite of manifest.scene.assets){
  assert(sprite.url.startsWith('/story-vocabulary/zaqzouq-return-20261213/'),'Unexpected revised scene URL');
  assert(hash(await fetchBytes('https://www.aarem.net'+sprite.url,'image/webp'))===sprite.sha256,'Published revised scene differs');
}
const rows=JSON.parse(await readFile(snapshot,'utf8'));assert(rows.length===1,'Expected one reviewed story');
const update=splitZaqzouqReturn(rows[0],manifest);
await mkdir(output,{recursive:true});
await writeFile(resolve(output,'patch.sql'),zaqzouqReturnSQL(update));
await writeFile(resolve(output,'prepared-updates.json'),JSON.stringify([update],null,2));
await writeFile(resolve(output,'media-verification.json'),JSON.stringify({marker:markerUrl,manifestSha256:hash(bytes),assets:manifest.assets,scene:manifest.scene,source:manifest.source,databaseModified:false},null,2));
console.log(JSON.stringify({zaqzouqReturnPublicationPlan:'verified-and-prepared',id:update.id,pages:7,independentObjects:67,
  beforeContentMD5:update.before.contentMD5,afterContentMD5:zaqzouqReturnMD5(update.content),databaseModified:false}));
