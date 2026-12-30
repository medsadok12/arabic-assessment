import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { introductionsDelivery } from '../lib/introductions-delivery.mjs';
import { deliverLamSeven } from '../lib/lam-m172/lam-seven-delivery.mjs';
import { withM175Assets, m175Directory } from '../lib/m175-assets.mjs';
import { withM176Delivery } from '../lib/m176-delivery.mjs';
import { withM177Assets, m177Clips, m177Directory, m177Recordings } from '../lib/m177-assets.mjs';
import { withM177Delivery } from '../lib/m177-delivery.mjs';

const slug = 'arem-u1-m177-20261230-51b9791f11';
const digest = data => createHash('sha256').update(data).digest('hex');
const check = (ok, part) => { if (!ok) throw Error('M177 check failed: ' + part); };

function verifyPage(name, original, query) {
  const params = new URLSearchParams(query);
  const previous = withM176Delivery(name, original, params).toString('utf8');
  const current = withM177Delivery(name, original, params).toString('utf8');
  const styles = [...current.matchAll(/<style data-m175-lam>[\s\S]*?<\/style>/g)];
  const players = [...current.matchAll(/<script data-m175-player>([\s\S]*?)<\/script>/g)];
  check(styles.length === 1 && players.length === 1, name + ' instruction controls');
  const css = styles[0][0], [script, body] = players[0];
  // Only the two approved blocks from the final audition may be added.
  check(digest(css) === '9f41d3f68cf2de2a91a1f99f8362fc50a5cee6117318648642fff0d44a439ea3', 'style');
  check(digest(script) === 'f001854ed3103b2a8ff6c43c561d03fafc069f39456be98994bf40898dd41c33', 'player');
  check(current.replace(css + '\n', '').replace(script + '\n', '') === previous, name + ' audience content');
  check(previous.includes('<script data-m174-player>'), name + ' question and model audio');
  if (name === '1/lesson.html') {
    const recorder = current.indexOf('<script data-m176-responses>');
    check(recorder >= 0 && recorder < players[0].index, 'student response controls');
  }
  new Script(body, {filename: 'm177-lam.js'});
  const labels = JSON.parse(body.match(/const recordings=(\{[^\n]+\});/)[1]);
  check(Object.keys(labels).length === 78 && Object.keys(m177Recordings).every(k => labels[k]?.[0]),
    'Arabic recording map');
}

export async function prepareM177({client, storage, filePath, assets, read, pool}) {
  const inventory = withM177Assets(withM175Assets(assets));
  const recordings = Object.entries(m177Recordings);
  check(Object.keys(m177Clips).length === 57 && new Set(recordings.map(([,id]) => id)).size === 78,
    '57 new and 21 shared recordings');
  await pool(recordings, 4, async ([cue, id]) => {
    const file = cue + '.mp3';
    const pair = inventory[m177Directory + file];
    check(pair?.[0] === id && pair[1] === id, 'audio route ' + cue);
    if (!Object.hasOwn(m177Clips, cue)) {
      // prepareM175 has already checked these private objects in the same build.
      const existing = inventory[m175Directory + file];
      check(existing?.[0] === id && existing[1] === id, 'shared recording ' + cue);
      return;
    }
    const path = filePath(id);
    let {data} = await storage.download(path);
    if (!data) {
      // The temporary transfer is only needed on first import. Never overwrite
      // an existing object, and verify both source and destination by digest.
      const {data: row, error} = await client.from('owner_study_assets')
        .select('content_b64').eq('slug', slug).eq('file_path', file).single();
      check(!error && row?.content_b64, 'private transfer ' + cue);
      const bytes = Buffer.from(row.content_b64, 'base64');
      check(digest(bytes) === id, 'transfer digest ' + cue);
      const {error: upload} = await storage.upload(path, bytes, {
        contentType: 'audio/mpeg', cacheControl: '0', upsert: false,
      });
      if (upload && Number(upload.statusCode) !== 409 && !/duplicate|already exists/i.test(upload.message))
        throw Error('M177 private upload failed ' + cue);
      data = (await storage.download(path)).data;
    }
    check(data && digest(Buffer.from(await data.arrayBuffer())) === id, 'stored digest ' + cue);
  });
  console.log('M177 checked 57 private recordings and 21 M175 aliases');
  await pool([0, 1], 2, async role => {
    for (const name of ['1/lesson.html', '1/try.html']) {
      const id = inventory[name]?.[role];
      check(/^[0-9a-f]{64}$/.test(id), 'audience page ' + name);
      const resource = {name, id};
      const original = name === '1/lesson.html'
        ? await deliverLamSeven(resource, read) : await introductionsDelivery(resource, read, null);
      verifyPage(name, original, 'lesson=3');
      if (name === '1/lesson.html') verifyPage(name, original, '');
      const other = name === '1/lesson.html' ? ['lesson=4'] : ['', 'lesson=1', 'lesson=2', 'lesson=4'];
      for (const query of other) {
        const params = new URLSearchParams(query);
        check(withM177Delivery(name, original, params).equals(withM176Delivery(name, original, params)),
          'unrelated edition ' + name + ' ' + query);
      }
    }
    console.log('M177 verified approved Lam and practice controls, preserved responses and isolation:',
      role ? 'learner' : 'teacher');
  });
}
