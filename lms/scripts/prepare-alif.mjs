import { checkAlifInteraction } from './check-alif-interaction.mjs';
import { createHash } from 'node:crypto';
import { alifTextId, recordings, printed, alifAudio, withAlifAssets } from '../lib/alif-assets.mjs';
import { deliverLamSeven } from '../lib/lam-m172/lam-seven-delivery.mjs';
import { verifyAlifPages } from './verify-alif-pages.mjs';

const transfer = 'arem-u1-alif-20261230-fbd44a-fb8879';
const partsTransfer = 'arem-u1-alif-p3t4-20270101-d211b86c9884';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const check = (yes, what) => { if (!yes) throw Error('Alif verification failed: ' + what); };

// One-time import into the private academy-curriculum bucket. A rebuild only
// needs the immutable, verified objects. Never rewrite an existing file.
async function ensure(ctx, file, id, size) {
  const { client, storage, filePath } = ctx;
  const key = filePath(id);
  let { data } = await storage.download(key);
  if (!data) {
    const parts = [];
    const count = size ? Math.ceil(size / 214000) : 1;
    for (let i = 0; i < count; i++) {
      const part = count === 1 ? file : file + '.part' + i;
      const {data: row, error} = await client.from('owner_study_assets')
        .select('content_b64').eq('slug', file.startsWith('clear/') ? partsTransfer : transfer).eq('file_path',part).single();
      check(!error && row?.content_b64, 'transfer ' + part);
      parts.push(Buffer.from(row.content_b64,'base64'));
    }
    const bytes = Buffer.concat(parts);
    check((!size || bytes.length === size) && digest(bytes) === id, 'transfer bytes ' + file);
    const {error} = await storage.upload(key, bytes, {
      contentType: file === 'alif-text.json' ? 'application/json' : size ? 'application/pdf' : file.endsWith('.wav') ? 'audio/wav' : 'audio/mpeg', cacheControl:'0', upsert:false,
    });
    if (error && Number(error.statusCode) !== 409 && !/duplicate|already exists/i.test(error.message))
      throw Error('Alif storage unavailable ' + file);
    data = (await storage.download(key)).data;
  }
  check(data && digest(Buffer.from(await data.arrayBuffer())) === id, 'private object ' + file);
}

export async function prepareAlif(ctx) {
  const { assets, read, pool } = ctx;
  const next = withAlifAssets(assets);
  const jobs = new Map();
  for (const [file, id] of Object.entries(recordings)) {
    check(next[alifAudio+file].every(h => h === id), file);
    if (!jobs.has(id)) jobs.set(id, [file, id]);
  }
  check(jobs.size === 169 && Object.keys(recordings).length === 172, 'audio inventory');
  for (const [name, [id, previous, approved, size]] of Object.entries(printed)) {
    if (name.endsWith('/listening.pdf')) {
      const current = await deliverLamSeven({name,id}, read);
      check(digest(current) === previous, 'previous Laam print edition');
    } else check(previous === id, 'original print ' + name);
    check(Boolean(next[name][1]) === name.endsWith('/book4.pdf'), 'print access ' + name);
    jobs.set(approved, [name.split('/').pop(), approved, size]);
  }
  await pool([...jobs.values()], 5, job => ensure(ctx, ...job));
  console.log('Alif verified 169 private recordings for 172 paths, 3 print digests, prior Laam edition and print access');
  await ensure(ctx, 'alif-text.json', alifTextId);
  await verifyAlifPages({assets:next, read});
  await checkAlifInteraction({assets:next,read});
  console.log('Alif verified both private lesson and practice editions');
}
