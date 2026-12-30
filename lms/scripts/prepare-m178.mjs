import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Script } from 'node:vm';
import { directory, recordings, cueMap, withM178Assets } from '../lib/m178-assets.mjs';
import { withM177Delivery } from '../lib/m177-delivery.mjs';
import { withM178Delivery } from '../lib/m178-delivery.mjs';
import { baaTargets } from '../lib/m178-baa.mjs';
import { introductionsDelivery } from '../lib/introductions-delivery.mjs';
import { greetingsDelivery } from '../lib/greetings-delivery.mjs';

const slug = 'arem-u1-m178-20261230-9390fe30c657';
const hash = b => createHash('sha256').update(b).digest('hex');
const check = (ok, label) => { if (!ok) throw Error('M178 check failed: ' + label); };

function player(html, name) {
  const blocks = [...html.matchAll(new RegExp('<script data-m178-' + name + '>([\\s\\S]*?)</script>', 'g'))];
  check(blocks.length === 1, name + ' player count');
  new Script(blocks[0][1], {filename: name + '-instructions.js'});
  return blocks[0][1];
}

async function verifyEdition({assets, read, pool}, role) {
  const params = new URLSearchParams();
  const name = '1/greetings/index.html';
  const id = assets[name][role];
  const page = await readFile(new URL('../.private-greetings/' + id + '.html', import.meta.url));
  const prev = withM177Delivery(name, page, params);
  const html = withM178Delivery(name, prev, params).toString();
  const baa = player(html, 'baa');
  check(html.includes('data-m176-responses') && html.includes('data-m174-player'), 'Baa previous controls');
  const scripts = [html];
  const external = [...html.matchAll(/<script\b[^>]*\bsrc=["'](?:\.\/)?([\w-]+\.js)(?:\?[^"']*)?["']/g)]
    .map(m => '1/greetings/' + m[1]).filter(f => baaTargets.includes(f));
  await pool(external, 4, async key => {
    const file = {name:key, id:assets[key][role]};
    const input = await greetingsDelivery(file, read, k => assets[k] ? {id:assets[k][role]} : null);
    const content = withM178Delivery(key, withM177Delivery(key,input,params), params).toString();
    new Script(content, {filename:key});
    scripts.push(content);
  });
  const combined = scripts.join('\n');
  const n = combined.split('window.BaaVoice?.bind(').length - 1;
  check(n === 15 && combined.includes('window.BaaVoice?.connect(') && combined.includes('tapImage'), 'Baa handlers ' + role + ' ' + n);
  const exercise = '1/try.html';
  const original = await introductionsDelivery({name:exercise, id:assets[exercise][role]}, read, null);
  const players = [baa];
  for (let k=1; k<=4; k++) {
    const query = new URLSearchParams('lesson=' + k);
    const earlier = withM177Delivery(exercise,original,query);
    const next = withM178Delivery(exercise,earlier,query);
    if (k === 4) { check(next.equals(earlier), 'lesson 4 unchanged'); continue; }
    const content = next.toString();
    const script = player(content, 'practice');
    check(script.includes('class TurnRecorder') && content.includes('data-m174-player'), 'response controls');
    check(k !== 3 || content.includes('data-m175-player'), 'Lam player');
    players.push(script);
  }
  const all = players.join('\n');
  const cues = Object.entries(cueMap(''));
  check(cues.length === 54 && cues.every(([key,item]) => all.includes(JSON.stringify(key)+':{"text":'+JSON.stringify(item.text)) && all.includes(item.src)), 'cue map');
  console.log('M178 checked', role ? 'learner' : 'teacher', '15 Baa bindings, 54 keys, 3 practice players and lesson 4 isolation');
}

export async function prepareM178(ctx) {
  const {client, storage, filePath, assets, pool} = ctx;
  const files = Object.entries(recordings);
  const inventory = withM178Assets(assets);
  check(files.length === 49 && new Set(Object.values(recordings)).size === 49, 'inventory');
  await pool(files, 4, async ([file,id]) => {
    check(inventory[directory+file].every(value => value===id), file);
    const path = filePath(id);
    let {data} = await storage.download(path);
    if (!data) {
      // First build only. No public URLs, playback or overwrite.
      const {data:entry,error} = await client.from('owner_study_assets')
        .select('content_b64').eq('slug', slug).eq('file_path', file).single();
      check(!error && entry?.content_b64, 'transfer ' + file);
      const bytes = Buffer.from(entry.content_b64, 'base64');
      check(hash(bytes)===id, 'transfer digest ' + file);
      const {error: issue} = await storage.upload(path, bytes, {contentType:'audio/mpeg',cacheControl:'0',upsert:false});
      if (issue && Number(issue.statusCode)!==409 && !/duplicate|already exists/i.test(issue.message)) throw Error('M178 private import failed ' + file);
      data = (await storage.download(path)).data;
    }
    check(data && hash(Buffer.from(await data.arrayBuffer())) === id, 'stored digest ' + file);
  });
  console.log('M178 verified 49 private instruction file digests');
  await pool([0,1], 2, role => verifyEdition(ctx,role));
}
