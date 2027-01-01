import { verifyClassroomRelease } from './verify-classroom-release.mjs';
import { prepareAlif } from './prepare-alif.mjs';
import { prepareM178 } from './prepare-m178.mjs';
import { prepareClassFilm } from './prepare-class-film.mjs';
import { prepareLamFilm } from './prepare-lam-film.mjs';
import { prepareM177 } from './prepare-m177.mjs';
import { withM176Delivery } from '../lib/m176-delivery.mjs';
import { verifyResponses } from './verify-responses.mjs';
import { prepareM175 } from './prepare-m175.mjs';
import { prepareM174 } from './prepare-m174.mjs';
// Production-only, idempotent import. Only release the directory after every private
// object exists and matches the approved manifest. Never fetch lessons from an external site.
import { createClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { withFirstBaa, firstBaaDigests, baaLocationDigest, baaLocationPath } from '../lib/greetings-first-baa.mjs';
import { baaClips, withBaaClips } from '../lib/greetings-syllable-audio.mjs';
import { prepareLam } from './prepare-lam.mjs';
import { verifyIntroductions } from './verify-introductions.mjs';
import { prepareGreetings } from './prepare-greetings.mjs';
import { ensureSamiName } from './mim-sami-name.mjs';
import { talkAudio, withTalkAudio, samiNameDigest } from '../lib/greetings-talk-audio.mjs';

import { gardenFiles, gardenMovie } from '../lib/greetings-garden.mjs';

const bucket = 'academy-curriculum';
const buffer = readFileSync(new URL('../content/level-one.json', import.meta.url));
const plan = JSON.parse(buffer);
const releaseAssets = withBaaClips(withFirstBaa(withTalkAudio(plan.assets)));
const digest = data => createHash('sha256').update(data).digest('hex');
const revision = digest(buffer);
const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const storage = client.storage.from(bucket);
const filePath = hash => 'level-1/files/' + hash;
const marker = 'level-1/ready/' + revision + '.json';
const { data: buckets, error: listError } = await client.storage.listBuckets();
if (listError) throw new Error('Cannot confirm private storage configuration');
const existing = buckets.find(item => item.id === bucket);
if (!existing) {
  const { error } = await client.storage.createBucket(bucket, { public: false });
  if (error) throw new Error('Cannot create private curriculum bucket');
}
const { data: settings, error } = await client.storage.getBucket(bucket);
if (error || settings?.public !== false) throw new Error('Curriculum storage must be private');
const { data: status } = await storage.download(marker);
if (status && (await status.text()) === JSON.stringify({revision})) {
  console.log('Private curriculum already verified', revision.slice(0,12));
} else {
  await importAll();
}
// Stage only once from the private owner library, as with the first-baa
// recordings. All future builds verify the stored objects independently.
for (const [name,id] of Object.entries(gardenFiles)) {
  const key = filePath(id);
  let {data} = await storage.download(key);
  if (!data) {
    const slug = name === gardenMovie ? 'arem-l01-garden-' + id.slice(0,12) : 'arem-l01-garden-a32833875467';
    const parts = name === gardenMovie
      ? Array.from({length:34}, (_,i) => 'video-'+String(i).padStart(2,'0'))
      : ['cover.webp'];
    const chunks = new Array(parts.length);
    await pool(parts, 4, async part => {
      const {data:row,error} = await client.from('owner_study_assets')
        .select('content_b64').eq('slug',slug).eq('file_path',part).single();
      if (error || !row?.content_b64) throw Error('Missing private garden media');
      chunks[parts.indexOf(part)] = Buffer.from(row.content_b64,'base64');
    });
    const bytes = Buffer.concat(chunks);
    if (digest(bytes) !== id) throw Error('Invalid garden media transfer');
    const {error:upload} = await storage.upload(key, bytes, {
      contentType: name === gardenMovie ? 'video/mp4' : 'image/webp',
      cacheControl:'0', upsert:false,
    });
    if (upload && Number(upload.statusCode) !== 409 && !/duplicate|already exists/i.test(upload.message))
      throw Error('Private garden media upload failed');
    data = (await storage.download(key)).data;
  }
  if (!data || digest(Buffer.from(await data.arrayBuffer())) !== id)
    throw Error('Invalid private garden media');
}
console.log('Greetings p1-t2: private film and poster verified');
// Rebuild against the verified private release, including on a marker hit.
// The three approved recordings are staged once in the owner's private
// lesson library. No user identity, media or credentials enter the build log.
// Further builds use only the verified, content-addressed storage objects.
await pool(firstBaaDigests, 3, async id => {
  const key = filePath(id);
  let {data} = await storage.download(key);
  if (!data) {
    const lang = ['ar','en','fr'].find(code =>
      releaseAssets['1/greetings/audio/'+code+'-inWord.mp3'].every(value => value === id));
    if (!lang) throw Error('Check private cue mapping');
    const {data: row, error} = await client.from('owner_study_assets')
      .select('content_b64').eq('slug','arem-l01-first-baa-20261228')
      .eq('file_path',lang+'-inWord.mp3').single();
    if (error || !row?.content_b64) throw Error('First baa instruction unavailable or invalid');
    const bytes = Buffer.from(row.content_b64, 'base64');
    if (digest(bytes) !== id) throw Error('First baa instruction unavailable or invalid');
    const {error: upload} = await storage.upload(key, bytes, {
      contentType:'application/octet-stream', cacheControl:'0', upsert:false,
    });
    if (upload && Number(upload.statusCode) !== 409 && !/duplicate|already exists/i.test(upload.message))
      throw Error('First baa instruction upload failed');
    data = (await storage.download(key)).data;
  }
  if (!data || digest(Buffer.from(await data.arrayBuffer())) !== id)
    throw Error('First baa instruction unavailable or invalid');
});
console.log('Greetings p3-t12: approved first baa recordings checked', firstBaaDigests.length);

// M79: a single approved Arabic listening question, shared by both editions.
// Read the temporary private transfer only once. Later builds verify the stored bytes.
if (releaseAssets[baaLocationPath]?.length !== 2 ||
    !releaseAssets[baaLocationPath].every(id => id === baaLocationDigest))
  throw Error('Invalid greetings p3-t15 mapping');
await pool([baaLocationDigest], 1, async id => {
  const key = filePath(id);
  let { data } = await storage.download(key);
  if (!data) {
    const { data: row, error } = await client.from('owner_study_assets')
      .select('content_b64').eq('slug', 'arem-l01-baa-t15-20261229')
      .eq('file_path', 'ar-p3-t15.mp3').single();
    if (error || !row?.content_b64) throw Error('Missing authorized p3-t15 transfer');
    const bytes = Buffer.from(row.content_b64, 'base64');
    if (digest(bytes) !== id) throw Error('Invalid p3-t15 transfer');
    const { error: upload } = await storage.upload(key, bytes, {
      contentType: 'audio/mpeg', cacheControl: '0', upsert: false,
    });
    if (upload && Number(upload.statusCode) !== 409 && !/duplicate|already exists/i.test(upload.message))
      throw Error('Private p3-t15 transfer failed');
    data = (await storage.download(key)).data;
  }
  if (!data || digest(Buffer.from(await data.arrayBuffer())) !== id)
    throw Error('Invalid private p3-t15 recording');
});
console.log('Greetings p3-t15: verified private M79 Arabic cue for both editions');

// Reuse the approved recordings. The private transfer is only needed for
// the first build. Concurrent builds may race to create the same object.
await pool(Object.entries(baaClips), 4, async ([path, id]) => {
  const key = filePath(id);
  let {data} = await storage.download(key);
  if (!data) {
    const {data: row, error} = await client.from('owner_study_assets')
      .select('content_b64').eq('slug', 'arem-l01-syllables-m80-20261228')
      .eq('file_path', path.split('/').at(-1)).single();
    if (error || !row?.content_b64) throw Error('Missing approved syllable transfer: '+path);
    const bytes = Buffer.from(row.content_b64, 'base64');
    if (digest(bytes) !== id) throw Error('Invalid syllable transfer: '+path);
    const {error: upload} = await storage.upload(key, bytes, {
      contentType: 'application/octet-stream', cacheControl: '0', upsert: false
    });
    if (upload && Number(upload.statusCode) !== 409 && !/duplicate|already exists/i.test(upload.message))
      throw Error('Cannot store approved syllable: '+path);
    data = (await storage.download(key)).data;
  }
  if (!data || digest(Buffer.from(await data.arrayBuffer())) !== id)
    throw Error('Check private syllable recording: '+path);
});
console.log('Greetings p3-t16 and t18: verified private recordings', Object.keys(baaClips).length);
const recordings = Object.values(talkAudio);
await pool(recordings, 4, async id => {
  const key = filePath(id);
  let { data } = await storage.download(key);
  if (!data) {
    const {data: row, error} = await client.from('arem_talk_six_transfer')
      .select('payload').eq('digest', id).single();
    if (error || !row?.payload?.startsWith('\\x')) throw Error('Missing private dialogue recording');
    const bytes = Buffer.from(row.payload.slice(2), 'hex');
    if (digest(bytes) !== id) throw Error('Invalid dialogue transfer');
    const {error: upload} = await storage.upload(key, bytes, {
      contentType:'application/octet-stream', cacheControl:'0', upsert:false,
    });
    if (upload && Number(upload.statusCode) !== 409 && !/duplicate|already exists/i.test(upload.message))
      throw Error('Private dialogue upload failed');
    data = (await storage.download(key)).data;
  }
  if (!data || digest(Buffer.from(await data.arrayBuffer())) !== id)
    throw Error('Dialogue recording verification failed');
});
console.log('Greetings p2-t6: verified private recordings', recordings.length);
async function readPrivateAsset(id) {
  const { data, error } = await storage.download(filePath(id));
  if (!data || error) throw Error('Missing private lesson asset');
  return Buffer.from(await data.arrayBuffer());
}
await ensureSamiName(storage, filePath, samiNameDigest);
await verifyIntroductions(releaseAssets, readPrivateAsset, pool);
await prepareLam({client, storage, filePath, assets:releaseAssets, read:readPrivateAsset, pool});
await prepareGreetings(releaseAssets, readPrivateAsset, pool, new URL('../.private-greetings/', import.meta.url));
await prepareM174({client,storage,filePath,assets:releaseAssets,read:readPrivateAsset,pool});
await prepareM175({client,storage,filePath,assets:releaseAssets,read:readPrivateAsset,pool});
await verifyResponses({assets: releaseAssets, read: readPrivateAsset, deliver: withM176Delivery});

await prepareM177({client, storage, filePath, assets: releaseAssets, read: readPrivateAsset, pool});
await prepareClassFilm({client, storage, filePath, assets: releaseAssets, read: readPrivateAsset, pool});
await prepareLamFilm({client, storage, filePath, assets: releaseAssets, read: readPrivateAsset, pool});
await prepareM178({client, storage, filePath, assets: releaseAssets, read: readPrivateAsset, pool});
await prepareAlif({client, storage, filePath, assets: releaseAssets, read: readPrivateAsset, pool});

await verifyClassroomRelease({assets:releaseAssets, read:readPrivateAsset, pool});

async function pool(items, workers, action) {
  const queue = items.slice();
  await Promise.all(Array.from({ length: workers }, async () => {
    while (queue.length) {
      const item = queue.shift();
      for (let attempt = 0; ; attempt++) {
        try { await action(item); break; }
        catch (err) {
          if (attempt >= 3) throw err;
          await delay(700 * 2 ** attempt);
        }
      }
    }
  }));
}
async function importAll() {
  for (const [batch, spec] of Object.entries(plan.batches)) {
    const { parts, hash, blobs } = spec;
    const chunks = new Array(parts);
    await pool(Array.from({ length: parts }, (_, n) => n), 4, async part => {
      const {data, error} = await client.from('arem_level_one_transfer').select('payload')
        .eq('batch',batch).eq('part',part).single();
      if (error || !data?.payload?.startsWith('\\x')) throw new Error('Missing course data: ' + batch + ' ' + part);
      chunks[part] = Buffer.from(data.payload.slice(2), 'hex');
    });
    const payload = Buffer.concat(chunks);
    chunks.length = 0;
    if (digest(payload) !== hash) throw new Error('Incomplete transfer: ' + batch);
    let count = 0;
    await pool(Object.entries(blobs), 12, async ([id,[offset,size,originalLength]]) => {
      const compressed = payload.subarray(offset, offset + size);
      const raw = size === originalLength ? compressed : inflateSync(compressed, {maxOutputLength: originalLength});
      if (raw.length !== originalLength || digest(raw) !== id) throw new Error('Invalid object: ' + id);
      const key = filePath(id);
      // Never overwrite an existing object. A duplicate is acceptable only after byte verification.
      const {error} = await storage.upload(key,raw,{contentType:'application/octet-stream',cacheControl:'0',upsert:false});
      if (error && !/duplicate|already exists|resource already/i.test(error.message) && Number(error.statusCode)!==409)
        throw new Error('Private upload failed: ' + id + ' (' + (error.statusCode ?? 'unknown') + ')');
      const { data } = await storage.download(key);
      if (!data || digest(Buffer.from(await data.arrayBuffer())) !== id) throw new Error('Verification failed: ' + id);
      if (++count % 200 === 0) console.log('Verified', batch, count);
    });
    console.log('Verified private batch', batch, count);
  }
  const {error} = await storage.upload(marker, Buffer.from(JSON.stringify({revision})), {contentType:'application/json',upsert:false});
  if (error) throw new Error('Cannot mark private release ready');
  console.log('Private curriculum verified',revision.slice(0,12));
}
