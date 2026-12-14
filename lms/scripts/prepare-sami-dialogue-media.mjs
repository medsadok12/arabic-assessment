// Immutable objects only. The live story is switched separately after public readback.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { readAlongWords } from '../lib/story-read-along.js';

const dir = new URL('../content/stories/where-is-the-red-ball/cat-dialogue-20261214/', import.meta.url);
const page = JSON.parse(await readFile(new URL('manifest.json', dir), 'utf8'));
const { storyId, audio, alignment, words } = page;
const base = 'https://uqspozzkzyytwwidojxv.supabase.co';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const args = process.argv.slice(2);
assert(!args.length || (args.length === 1 && args[0] === '--publish'));
assert.equal(storyId, '2eddc112-d20f-4182-95cb-7eaecd719860');
assert.equal(page.pageNumber, 10);
assert.equal(page.text, 'ضَحِكَ وَقَالَ: «آه! أَنْتِ الَّتِي أَخَذْتِ كُرَتِي!»');
assert.deepEqual(readAlongWords(page.text).map(w => w.text), words);
assert.equal(words.length, 7);
assert.equal(audio.path, 'stories/audio/' + storyId + '-cat-dialogue-' + audio.sha256.slice(0, 16) + '.wav');
assert.equal(alignment.path, 'stories/read-along/timings/v1/' + hash(JSON.stringify([audio.url, words])) + '.json');

async function checked(asset, file, type) {
  assert.equal(asset.file, file);
  assert.equal(asset.contentType, type);
  assert.equal(asset.url, base + '/storage/v1/object/public/media/' + asset.path);
  const bytes = await readFile(new URL(file, dir));
  assert.equal(hash(bytes), asset.sha256);
  return { ...asset, bytes };
}

const voice = await checked(audio, 'corrected.wav', 'audio/wav');
const cues = await checked(alignment, 'timings.json', 'application/json');
const wav = voice.bytes;
assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ');
assert.equal(wav.toString('ascii', 36, 40), 'data');
assert.deepEqual([wav.readUInt16LE(20), wav.readUInt16LE(22), wav.readUInt32LE(24), wav.readUInt16LE(34)],
  [1, 1, 44100, 16]);
assert.equal(wav.length - 44, wav.readUInt32LE(40));
assert.equal((wav.length - 44) / 88200, page.seconds);
const { timings } = JSON.parse(cues.bytes);
assert.equal(timings.length, words.length);
for (const [i, t] of timings.entries()) {
  assert(t.index === i && Number.isFinite(t.start) && Number.isFinite(t.end)
    && t.start >= (timings[i - 1]?.end ?? 0) && t.end > t.start && t.end <= page.seconds);
}

async function verified(asset, suffix = '') {
  const res = await fetch(asset.url + suffix, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(20000) });
  if ([400, 404].includes(res.status)) return false;
  assert(res.ok, 'Cannot read Sami dialogue media: ' + res.status);
  assert.equal(res.headers.get('content-type')?.split(';')[0], asset.contentType);
  assert.equal(hash(Buffer.from(await res.arrayBuffer())), asset.sha256);
  return true;
}

async function publish(asset) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  assert(process.env.VERCEL_ENV === 'production' && key &&
    process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '') === base);
  if (await verified(asset)) return;
  const res = await fetch(base + '/storage/v1/object/media/' + asset.path, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': asset.contentType,
      'cache-control': '31536000', 'x-upsert': 'false' },
    body: asset.bytes,
  });
  assert(res.ok || res.status === 409, 'Cannot save Sami dialogue media: ' + res.status);
  for (const wait of [0, 750, 2500, 5000]) {
    if (wait) await delay(wait);
    if (await verified(asset, wait ? '?verify=' + wait : '')) return;
  }
  assert.fail('Sami dialogue readback failed');
}

if (args[0] === '--publish') await Promise.all([voice, cues].map(publish));
console.log(JSON.stringify({ samiDialogue: args.length ? 'published-and-verified' : 'validated',
  page: 10, seconds: page.seconds, words: timings.length, storyRowsModified: false }));
