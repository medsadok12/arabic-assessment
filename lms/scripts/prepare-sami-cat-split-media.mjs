// Idempotent, production-only preparation of reviewed assets. Never updates a story row.
// Versioned destinations are verified on builds; existing files are never overwritten.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const directory = new URL('../content/stories/where-is-the-red-ball/cat-split-20261208/',import.meta.url);
const manifest = JSON.parse(await readFile(new URL('manifest.json',directory),'utf8'));
const assert = (condition,message) => { if (!condition) throw Error(message); };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const ID = '2eddc112-d20f-4182-95cb-7eaecd719860';
assert(manifest.storyId === ID && manifest.pages === 11 && manifest.assets.length === 2, 'Unexpected Sami split manifest');
const assets = [];
for (const [index,page] of manifest.assets.entries()) {
  assert(page.pageNumber === index+8 && page.alignment.words === [8,7][index], 'Split narration order changed');
  const timings = JSON.parse(await readFile(new URL(page.alignment.file,directory),'utf8')).timings;
  assert(timings.length === page.alignment.words && timings.every((word,i) => word.index === i && word.start >= 0
    && word.end > word.start && word.end <= [4.8,4.568754][index]
    && (!i || word.start >= timings[i-1].end)), 'Invalid observed word timings');
  const expectedKey = hash(JSON.stringify([page.audioUrl,page.paragraph.split(/\s+/u)]));
  assert(page.alignment.path === `stories/read-along/timings/v1/${expectedKey}.json`, 'Word cache does not match its narration and paragraph');
  for (const asset of [page.audio,page.alignment]) {
    assert(/^[a-z-]+\.(wav|json)$/.test(asset.file), 'Unexpected reviewed file name');
    const bytes = await readFile(new URL(asset.file,directory));
    assert(hash(bytes) === asset.sha256 && ['audio/wav','application/json'].includes(asset.contentType), 'Reviewed asset bytes changed');
    assert(asset.path.startsWith(`stories/audio/${ID}-cat-`) || /^stories\/read-along\/timings\/v1\/[a-f0-9]{64}\.json$/.test(asset.path), 'Unexpected storage destination');
    assets.push({...asset,bytes});
  }
}
if (!process.argv.includes('--publish')) {
  console.log(JSON.stringify({samiSplitMedia:'validated',assets:assets.length,pages:2,words:15,noDatabaseMutation:true}));
  process.exit(0);
}
assert(process.env.VERCEL_ENV === 'production', 'Split media publishing requires the authorized production deployment');
const base = String(process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/,'');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
assert(base === 'https://uqspozzkzyytwwidojxv.supabase.co' && key, 'Missing target media configuration');
const publicUrl = path => `${base}/storage/v1/object/public/media/${path}`;
async function present(path) {
  const response = await fetch(publicUrl(path),{signal:AbortSignal.timeout(20_000),cache:'no-store'});
  if (response.ok) return response;
  if ([400,404].includes(response.status)) return null;
  throw Error(`Split media lookup failed (${response.status})`);
}
for (const asset of assets) {
  let current = await present(asset.path);
  if (!current) {
    const response = await fetch(`${base}/storage/v1/object/media/${asset.path}`,{
      method:'POST',headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':asset.contentType,
        'cache-control':'31536000','x-upsert':'false'},body:asset.bytes,signal:AbortSignal.timeout(30_000),
    });
    assert(response.ok || response.status === 409, `Split media upload failed (${response.status})`);
    current = await present(asset.path);
  }
  assert(current && current.headers.get('content-type')?.split(';')[0] === asset.contentType,'Uploaded media type mismatch');
  assert(hash(Buffer.from(await current.arrayBuffer())) === asset.sha256,'Uploaded media differs from reviewed bytes');
  console.log(JSON.stringify({samiSplitAsset:asset.file,verified:true}));
}
console.log(JSON.stringify({samiSplitMedia:'published-and-verified',assets:4,storyRowModified:false}));
