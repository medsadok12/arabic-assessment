import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { introductionsDelivery } from '../lib/introductions-delivery.mjs';
import { m175Clips, m175Directory, withM175Assets } from '../lib/m175-assets.mjs';
import { withM175Delivery } from '../lib/m175-delivery.mjs';
import './verify-m175-meem.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const transfer = 'arem-u1-m175-20261230-490507a446';

export async function prepareM175({client, storage, filePath, assets, read, pool}) {
  const inventory = withM175Assets(assets);
  const pairs = Object.entries(m175Clips);

  // No user content is included in the repository or in the build log.
  // After the first successful import, only the private objects are needed.
  await pool(pairs, 4, async ([cue, id]) => {
    const file = cue + '.mp3';
    const key = filePath(id);
    const pair = inventory[m175Directory + file];
    if (pair?.[0] !== id || pair[1] !== id) throw Error('M175 invalid mapping ' + cue);
    let {data} = await storage.download(key);
    if (!data) {
      const {data: row, error} = await client.from('owner_study_assets')
        .select('content_b64').eq('slug', transfer).eq('file_path', file).single();
      if (error || !row?.content_b64) throw Error('M175 missing transfer ' + cue);
      const bytes = Buffer.from(row.content_b64, 'base64');
      if (digest(bytes) !== id) throw Error('M175 transfer digest ' + cue);
      const {error: upload} = await storage.upload(key, bytes, {
        contentType: 'audio/mpeg', cacheControl: '0', upsert: false,
      });
      if (upload && Number(upload.statusCode) !== 409 && !/duplicate|already exists/i.test(upload.message))
        throw Error('M175 private upload ' + cue);
      data = (await storage.download(key)).data;
    }
    if (!data || digest(Buffer.from(await data.arrayBuffer())) !== id)
      throw Error('M175 stored digest ' + cue);
  });
  console.log('M175 verified private recordings by digest:', pairs.length);
  const name = '1/introductions/index.html';
  await pool([0, 1], 2, async role => {
    const id = inventory[name][role];
    const original = await introductionsDelivery({name, id}, read, null);
    const html = withM175Delivery(name, original, new URLSearchParams()).toString('utf8');
    const scripts = [...html.matchAll(/<script data-m175-player>([\s\S]*?)<\/script>/g)];
    if (scripts.length !== 1 || !html.includes('window.Arem174=Object.freeze') ||
        !html.includes('window.Arem175=Object.freeze') || !html.includes('data-m175-meem'))
      throw Error('M175 missing or repeated player');
    new Script(scripts[0][1]);
    const keys = JSON.parse(scripts[0][1].match(/const recordings=(\{[^\n]+\});/)[1]);
    if (Object.keys(keys).length !== pairs.length || pairs.some(([cue]) => !keys[cue]?.[0]))
      throw Error('M175 incomplete delivered recording map');
    console.log('M175 checked delivered page, prompt player and all paths for',role ? 'learner' : 'teacher');
  });
}
