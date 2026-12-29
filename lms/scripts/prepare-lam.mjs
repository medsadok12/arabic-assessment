import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { lamClips, withLamClips } from '../lib/lam-m172/clips.mjs';
import { lam172Delivery } from '../lib/lam-m172/delivery.mjs';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const approved = {
  "1/activities.js": "743048a14fe572d0f12605d85f0e3d97a677f433a47fbb6d9f03b949aa678ba0",
  "1/lam.css": "32658733a9d2b3fa0cf03c86a12dd136602ce7a2f66cb06ff334ba0ef83d0d4f",
  "1/lam.js": "65744e57eba30e9b1f5db43f42c5d6aad253fd4085f7e356d9531408253cf95d",
  "1/content.js": "0b63f7727a701e2da3dfd1618c0cb2cdde18815079c09655d4fe5b6b87dd9bd9",
  "1/docs/book3.pdf": "3b0e9c9174590ae3cf144489396bfcd90a1bf939b604faa2bf112d007242a214",
  "1/docs/cards3.pdf": "07be1a2838e7ab02134c6f0854d48f4689cdc4060554acde4155557095b02506",
  "1/docs/listening.pdf": "82a6e89b05f8011f6a5facd22aac6f40b18e3898fb0c24c9c51b743c24db5316",
  "1/docs/teacher3.pdf": "21d368a1d141b137d779a5ebb2fdf1a5a4d601866178aafd4fba42b41eb2677f"
};
const reused = ['parts/bi','parts/laa','parts/lun','parts/bilal','ar-joinParts','en-joinParts','fr-joinParts']
  .map(key => '1/greetings/audio/' + key + '.mp3');

export async function prepareLam({client, storage, filePath, assets, read, pool}) {
  const inventory = withLamClips(assets);
  // Read the restricted draft only for initial provisioning. Subsequent
  // builds independently check the immutable files in private Storage.
  await pool([...reused, ...Object.keys(lamClips)], 3, async name => {
    const [id, learner] = inventory[name];
    if (!id || id !== learner) throw Error('Check lam audio inventory: ' + name);
    const path = filePath(id);
    let {data} = await storage.download(path);
    if (!data && lamClips[name] === id) {
      const {data: row, error} = await client.from('owner_study_assets')
        .select('content_b64').eq('slug', 'arem-l03-m172-audio-20261229')
        .eq('file_path', name.split('/').at(-1)).single();
      if (error || !row?.content_b64) throw Error('Missing approved lam audio: ' + name);
      const bytes = Buffer.from(row.content_b64, 'base64');
      if (digest(bytes) !== id) throw Error('Invalid lam transfer: ' + name);
      const {error: upload} = await storage.upload(path, bytes, {
        contentType:'audio/mpeg', cacheControl:'0', upsert:false
      });
      if (upload && Number(upload.statusCode) !== 409 && !/duplicate|already exists/i.test(upload.message))
        throw Error('Cannot store approved lam audio: ' + name);
      data = (await storage.download(path)).data;
    }
    if (!data || digest(Buffer.from(await data.arrayBuffer())) !== id)
      throw Error('Invalid private lam recording: ' + name);
  });
  console.log('Lam 3.10/12: verified 5 approved and 7 reused recordings');
  await pool(Object.entries(approved), 3, async ([name, expected]) => {
    for (const id of new Set(inventory[name].filter(Boolean))) {
      const output = await lam172Delivery({name,id},read);
      if (digest(output) !== expected) throw Error('Check approved lam output: ' + name);
      if (name.endsWith('.js')) new Script(output.toString('utf8'), {filename:name});
    }
  });
  // The classroom page may load external assets or inline their contents.
  const name = '1/lesson.html';
  for (const id of inventory[name]) {
    const html = (await lam172Delivery({name,id},read)).toString('utf8');
    for (const [file, marker] of [['content.js','lamClapParts'],['lam.js','parts/halun'],
          ['activities.js','act.clapParts'],['lam.css','lamClapParts']]) {
      if (!html.includes(file) && !html.includes(marker)) throw Error('Missing lesson asset: ' + file);
    }
  }
  console.log('Lam: verified both classroom editions, 4 exercise assets and 4 print files');
}
