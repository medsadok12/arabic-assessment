// Prepare the question and answer from the same original recording.
// Dry run by default. Use --source <wav> to check the actual split offline.
// Only --publish on production may create media. No story row is written.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { readAlongWords } from '../lib/story-read-along.js';

const directory = new URL('../content/stories/where-is-the-red-ball/window-dialogue-20261214/', import.meta.url);
const { storyId, source, assets } = JSON.parse(await readFile(new URL('metadata.json', directory), 'utf8'));
const base = 'https://uqspozzkzyytwwidojxv.supabase.co';
const publicUrl = path => base + '/storage/v1/object/public/media/' + path;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const timingPath = (url, words) => 'stories/read-along/timings/v1/' + hash(JSON.stringify([url, words])) + '.json';
const args = process.argv.slice(2);
const publish = args[0] === '--publish';
assert(!args.length || (publish && args.length === 1) || (args[0] === '--source' && args.length === 2),
  'Usage: prepare-sami-window-media.mjs [--source local.wav | --publish]');

assert.equal(storyId, '2eddc112-d20f-4182-95cb-7eaecd719860');
assert.equal(source.audioUrl, publicUrl('stories/audio/' + storyId + '-p8-1796456758080-rr5d4t.wav'));
assert.equal(source.originalWavSha256, '4de7c60c5dca1b65a7d3195a38544dd33e497557cc6cdf54bea30771e7075b27');
assert.equal(source.audioStoredInGit, false);
assert.deepEqual([source.frames, source.cutFrame, source.cutSeconds, source.sampleRate], [439513, 199332, 4.52, 44100]);
assert.equal(source.timingsUrl, publicUrl(timingPath(source.audioUrl, source.words)));
assert.equal(source.timingsSha256, '59078c4c20025541725b93a8879ec0b469b0e173e5bc7a4fcf390c7c057cd400');
assert.equal(hash(JSON.stringify({ timings: source.timings })), source.timingsSha256);
assert.deepEqual(assets.map(p => p.pageNumber), [12, 13]);
assert.deepEqual(assets.flatMap(p => p.words), source.words);

const media = [];
for (const [part, page] of assets.entries()) {
  const { audio, alignment, pageNumber, words } = page;
  const file = 'page-' + pageNumber;
  assert.deepEqual(readAlongWords(page.text).map(w => w.text), words);
  assert.equal(words.length, 8);
  assert.equal(page.frames, part ? source.frames - source.cutFrame : source.cutFrame);
  assert.equal(page.seconds, page.frames / source.sampleRate);
  assert(audio.derived && /^[a-f0-9]{64}$/.test(audio.sha256));
  assert.equal(audio.path, 'stories/audio/sami-window-20261214/' + file + '-' + audio.sha256.slice(0, 16) + '.wav');
  assert.equal(audio.url, publicUrl(audio.path));
  assert.equal(audio.contentType, 'audio/wav');
  assert.equal(alignment.path, timingPath(audio.url, words));
  assert.equal(alignment.url, publicUrl(alignment.path));
  assert.equal(alignment.contentType, 'application/json');
  assert.equal(alignment.file, file + '-timings.json');
  const bytes = await readFile(new URL(alignment.file, directory));
  assert.equal(hash(bytes), alignment.sha256);
  const { timings } = JSON.parse(bytes);
  assert.deepEqual(timings, alignment.timings);
  assert.equal(timings.length, words.length);
  for (const [i, t] of timings.entries()) {
    const original = source.timings[part * 8 + i];
    assert(t.index === i && original.index === part * 8 + i && t.start >= (timings[i-1]?.end ?? 0)
      && t.end > t.start && t.end <= page.seconds, 'Invalid window dialogue word boundary');
    for (const field of ['start', 'end']) {
      assert(Math.abs(t[field] + part * source.cutSeconds - original[field]) < 1e-9, 'Word offset changed');
    }
  }
  media.push({ ...audio, part }, { ...alignment, bytes });
}

function split(wav) {
  assert.equal(hash(wav), source.originalWavSha256, 'Original narration changed');
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ');
  assert.equal(wav.toString('ascii', 36, 40), 'data');
  assert.deepEqual([wav.readUInt16LE(20), wav.readUInt16LE(22), wav.readUInt32LE(24), wav.readUInt16LE(34)],
    [1, 1, 44100, 16], 'Expected 44.1 kHz mono PCM16');
  const pcm = wav.subarray(44);
  assert.equal(pcm.length, source.frames * 2);
  assert.equal(hash(pcm), source.originalPcmSha256);
  const parts = [pcm.subarray(0, source.cutFrame * 2), pcm.subarray(source.cutFrame * 2)].map((samples, i) => {
    const header = Buffer.from(wav.subarray(0, 44));
    header.writeUInt32LE(36 + samples.length, 4);
    header.writeUInt32LE(samples.length, 40);
    const bytes = Buffer.concat([header, samples]);
    assert.equal(hash(samples), assets[i].audio.pcmSha256);
    assert.equal(hash(bytes), assets[i].audio.sha256);
    return bytes;
  });
  assert(Buffer.concat(parts.map(bytes => bytes.subarray(44))).equals(pcm), 'Split lost or duplicated frames');
  return parts;
}

async function verified(asset) {
  const result = await fetch(asset.url, { redirect: 'error', signal: AbortSignal.timeout(20000), cache: 'no-store' });
  if ([400, 404].includes(result.status)) return false;
  assert(result.ok, 'Sami window media lookup failed: ' + result.status);
  assert.equal(result.headers.get('content-type')?.split(';')[0], asset.contentType);
  assert.equal(hash(Buffer.from(await result.arrayBuffer())), asset.sha256, 'Unexpected existing media bytes');
  return true;
}

async function publishMedia() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  assert(process.env.VERCEL_ENV === 'production' && key &&
    process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '') === base, 'Missing production media configuration');
  const found = await Promise.all(media.map(verified));
  if (found.every(Boolean)) return;
  const recording = await fetch(source.audioUrl, { redirect: 'error', signal: AbortSignal.timeout(20000), cache: 'no-store' });
  assert(recording.ok, 'Original Sami narration unavailable');
  const parts = split(Buffer.from(await recording.arrayBuffer()));
  for (const [i, asset] of media.entries()) {
    if (found[i]) continue;
    const saved = await fetch(base + '/storage/v1/object/media/' + asset.path, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': asset.contentType,
        'cache-control': '31536000', 'x-upsert': 'false' },
      body: asset.bytes ?? parts[asset.part],
    });
    assert(saved.ok || saved.status === 409, 'Sami window media upload failed: ' + saved.status);
    for (const wait of [0, 750, 2500, 5000]) {
      if (wait) await delay(wait);
      if (await verified(asset)) { found[i] = true; break; }
    }
    assert(found[i], 'Could not verify uploaded Sami window media');
  }
}

if (args[0] === '--source') split(await readFile(args[1]));
if (publish) await publishMedia();
console.log(JSON.stringify({ samiWindowMedia: publish ? 'published-and-verified' : args.length ? 'split-validated' : 'validated',
  pages: [12, 13], words: [8, 8], assets: media.length, storyRowsModified: false }));
