// Versioned media and actual read-along offsets only; never edits the story rows.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, relative, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { alignReadAlongWords, readAlongWords } from '../lib/story-read-along.js';
import { decodeReadAlongAudio, transcribeShortReadAlong } from '../lib/story-read-along-short.js';
import { NOOR_NAME, NOOR_STORIES, NOOR_AUDIO_PREFIX, NOOR_NARRATION_TEXT } from './noor-single-damma-correction.mjs';

const assert = (condition, message) => { if (!condition) throw Error(message); };
const hash = data => createHash('sha256').update(data).digest('hex');
const publicRoot = fileURLToPath(new URL('../public/', import.meta.url));
const manifestPath = new URL('../content/stories/noor-damma-20261212/media-manifest.json', import.meta.url);
const manifestBytes = await readFile(manifestPath);
const manifest = JSON.parse(manifestBytes);
assert(manifest.voice?.provider === 'ElevenLabs' && manifest.voice?.voiceId === 'A9ATTqUUQ6GHu0coCz8t', 'Approved Hamid voice required');
assert(manifest.review?.readyForPublication === true && typeof manifest.review?.basis === 'string' && manifest.review.basis.trim(), 'Recording review is not complete');
const keys = ['name', ...Object.values(NOOR_STORIES).flatMap(config => config.narrationPages.map(page => `${config.key}-${page}`))];
assert(manifest.entries?.length === 7 && new Set(manifest.entries.map(entry => entry.key)).size === 7
  && manifest.entries.every(entry => keys.includes(entry.key)), 'Expected isolated name and six Noor narrations');
const assets = [];
for (const entry of manifest.entries) {
  assert(/^\/story-audio\/noor-damma-20261212\/[a-z0-9-]+\.(?:mp3|wav)$/.test(entry.file), 'Unexpected corrected recording path');
  assert(entry.text === NOOR_NARRATION_TEXT[entry.key], 'Corrected page text changed beyond the Noor ending');
  const path = resolve(publicRoot, entry.file.slice(1));
  assert(!relative(publicRoot, path).startsWith('..'), 'Corrected recording escaped public root');
  const bytes = await readFile(path), sha256 = hash(bytes);
  assert(bytes.length > 1000 && bytes.length < 1_000_000 && sha256 === entry.sha256, 'Reviewed recording bytes changed');
  const type = entry.file.endsWith('.wav') ? 'audio/wav' : 'audio/mpeg';
  const audio = await decodeReadAlongAudio(bytes, type), seconds = audio.channelData[0].length / audio.sampleRate;
  const words = readAlongWords(entry.text);
  assert(seconds > .2 && seconds < 29 && words.length > 0 && typeof entry.text === 'string', 'Invalid corrected audio');
  assert(entry.key !== 'name' || entry.text === NOOR_NAME, 'The isolated name must have one damma');
  assets.push({ ...entry, bytes, seconds, words, sha256, type });
}
if (!process.argv.includes('--publish')) {
  console.log(JSON.stringify({ noorMedia: 'validated', entries: assets.map(({ key, sha256, seconds, words }) => ({ key, sha256, seconds, words: words.length })), storyRowsModified: false }));
  process.exit(0);
}
assert(process.env.VERCEL_ENV === 'production', 'Noor media publishing requires production');
const base = String(process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY, speechKey = process.env.AZURE_SPEECH_KEY?.trim();
const region = (process.env.AZURE_SPEECH_REGION || 'eastus').trim().toLowerCase();
assert(base === 'https://uqspozzkzyytwwidojxv.supabase.co' && key && speechKey && /^[a-z0-9]+$/.test(region), 'Missing corrected Noor publishing configuration');
const publicUrl = path => `${base}/storage/v1/object/public/media/${path}`;
async function present(path) {
  const response = await fetch(publicUrl(path), { cache: 'no-store', signal: AbortSignal.timeout(20000) });
  if (response.ok) return response;
  if ([400, 404].includes(response.status)) return null;
  throw Error(`Noor media lookup failed (${response.status})`);
}
async function upload(path, body, type) {
  const bytes = Buffer.isBuffer(body) ? body : Buffer.from(body);
  let response = await present(path);
  if (!response) {
    const saved = await fetch(`${base}/storage/v1/object/media/${path}`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': type, 'cache-control': '31536000', 'x-upsert': 'false' }, body: bytes, signal: AbortSignal.timeout(30000) });
    assert(saved.ok || saved.status === 409, `Noor media upload failed (${saved.status})`);
    response = await present(path);
  }
  assert(response && response.headers.get('content-type')?.split(';')[0] === type, 'Noor media unavailable or incorrect type');
  assert(hash(Buffer.from(await response.arrayBuffer())) === hash(bytes), 'Stored Noor bytes differ from reviewed recording');
  return publicUrl(path);
}
const complete = (timings, count, seconds) => Array.isArray(timings) && timings.length === count && timings.every((word, index) => word.index === index
  && Number.isFinite(word.start) && Number.isFinite(word.end) && word.start >= 0 && word.end > word.start && word.end <= seconds + .15
  && (!index || word.start >= timings[index - 1].start));
const results = [];
for (const asset of assets) {
  const extension = extname(asset.file);
  const path = `stories/audio/noor-damma-20261212/${basename(asset.file, extension)}-${asset.sha256.slice(0,16)}${extension}`;
  const source = await upload(path, asset.bytes, asset.type);
  assert(source.startsWith(NOOR_AUDIO_PREFIX), 'Unexpected Noor audio origin');
  let alignment = null;
  if (asset.key !== 'name') {
    const cacheKey = hash(JSON.stringify([source, asset.words.map(word => word.text)]));
    const cachePath = `stories/read-along/timings/v1/${cacheKey}.json`;
    const cached = await present(cachePath);
    let timings = cached ? (await cached.json()).timings : null;
    if (!cached) {
      // This observes word offsets. It does not certify the phonetic review.
      const result = await transcribeShortReadAlong({ bytes: asset.bytes, type: asset.type, text: asset.text, key: speechKey, region });
      timings = alignReadAlongWords(`<p>${asset.text}</p>`, result);
      assert(complete(timings, asset.words.length, asset.seconds), `Incomplete corrected word alignment ${asset.key}`);
      await upload(cachePath, JSON.stringify({ timings }), 'application/json');
    }
    assert(complete(timings, asset.words.length, asset.seconds), 'Stored corrected Noor alignment incomplete');
    alignment = { words: asset.words.length, alignedWords: timings.length, cache: publicUrl(cachePath), timings };
  }
  results.push({ key: asset.key, text: asset.text, sha256: asset.sha256, bytes: asset.bytes.length, seconds: asset.seconds, source, alignment });
}
const marker = { complete: true, version: 'noor-damma-20261212', voice: manifest.voice, review: manifest.review, entries: results, storyRowsModified: false };
const markerPath = `stories/imports/noor-damma-20261212-media-${hash(manifestBytes).slice(0,16)}.json`;
await upload(markerPath, JSON.stringify(marker), 'application/json');
console.log(JSON.stringify({ noorMedia: 'published-and-verified', marker: publicUrl(markerPath), entries: results.map(({ key, source, alignment }) => ({ key, source, alignedWords: alignment?.alignedWords })), storyRowsModified: false }));
