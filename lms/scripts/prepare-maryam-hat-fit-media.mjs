// Publishes reviewed visual media only; never changes a story/database row.
import { readFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { basename, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MARYAM_FIT_SLUG, MARYAM_FIT_PAGES } from './maryam-hat-fit-correction.mjs';

const assert=(condition,message)=>{if(!condition)throw Error(message);};
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const publicRoot=fileURLToPath(new URL('../public/',import.meta.url));
// This completed release is immutable. Later story/pose edits must not change
// the six files or the already-public verification marker for head-fit-v2.
const reviewedFiles = [
  'dog-hat-worn-v2.webp','hat-maryam-worn-v2.webp',
  'page-01-fit-v2.webp','page-04-fit-v2.webp','page-05-fit-v2.webp','page-07-fit-v2.webp',
].map(name=>`/story-scenes/maryam-hat/${name}`);
const assets=[];
for (const local of reviewedFiles) {
  const file=await realpath(resolve(publicRoot,local.slice(1)));
  assert(!relative(publicRoot,file).startsWith('..'),'Fitted asset escaped public directory');
  const bytes=await readFile(file),sha256=hash(bytes);
  assert(bytes.length>1000 && bytes.length<5_000_000,'Invalid fitted image');
  assert(bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP','Fitted image must be WebP');
  const name=basename(local).replace(/\.webp$/,`-${sha256.slice(0,16)}.webp`);
  assets.push({local,path:`pages/${MARYAM_FIT_SLUG}/${name}`,sha256,bytes});
}
if (!process.argv.includes('--publish')) {
  console.log(JSON.stringify({maryamHatFitMedia:'validated',pages:MARYAM_FIT_PAGES,assets:assets.length,noDatabaseMutation:true}));
  process.exit(0);
}
assert(process.env.VERCEL_ENV==='production','Fitted media publishing requires production');
const base=String(process.env.NEXT_PUBLIC_SUPABASE_URL||'').replace(/\/+$/,'');
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
assert(base==='https://uqspozzkzyytwwidojxv.supabase.co' && key,'Missing fitted media configuration');
const publicUrl=(bucket,path)=>`${base}/storage/v1/object/public/${bucket}/${path}`;
async function present(bucket,path) {
  const response=await fetch(publicUrl(bucket,path),{cache:'no-store',signal:AbortSignal.timeout(20_000)});
  if(response.ok)return response;
  if([400,404].includes(response.status))return null;
  throw Error(`Fitted media lookup failed (${response.status})`);
}
async function upload(bucket,path,bytes,type) {
  let response=await present(bucket,path);
  if(!response) {
    const saved=await fetch(`${base}/storage/v1/object/${bucket}/${path}`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':type,'cache-control':'31536000','x-upsert':'false'},body:bytes,signal:AbortSignal.timeout(30_000)});
    assert(saved.ok || saved.status===409,`Fitted media upload failed (${saved.status})`);
    response=await present(bucket,path);
  }
  assert(response && response.headers.get('content-type')?.split(';')[0]===type,'Fitted media unavailable or wrong type');
  assert(hash(Buffer.from(await response.arrayBuffer()))===hash(bytes),'Stored fitted media differs from reviewed bytes');
  return publicUrl(bucket,path);
}
const verified=[];
for(const asset of assets) {
  const url=await upload('stories',asset.path,asset.bytes,'image/webp');
  verified.push({local:asset.local,path:asset.path,publicUrl:url,sha256:asset.sha256,bytes:asset.bytes.length});
}
const marker={complete:true,slug:MARYAM_FIT_SLUG,version:'head-fit-v2',pages:MARYAM_FIT_PAGES,assets:verified,storyRowModified:false};
const markerPath='stories/imports/maryam-hat-fit-v2-media.json';
await upload('media',markerPath,Buffer.from(JSON.stringify(marker)),'application/json');
console.log(JSON.stringify({maryamHatFitMedia:'published-and-verified',assets:verified.length,marker:publicUrl('media',markerPath),storyRowModified:false}));
