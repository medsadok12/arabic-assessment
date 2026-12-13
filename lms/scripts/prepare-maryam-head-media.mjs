// Uploads one reviewed recording and observed word timings. Never edits stories.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { alignReadAlongWords, readAlongWords } from '../lib/story-read-along.js';
import { decodeReadAlongAudio, transcribeShortReadAlong } from '../lib/story-read-along-short.js';
import { MARYAM_HEAD_SLUG, MARYAM_HEAD_TEXT, MARYAM_HEAD_AUDIO, MARYAM_HEAD_AUDIO_PREFIX } from './maryam-head-addition.mjs';

const assert = (condition, message) => { if (!condition) throw Error(message); };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const manifestBytes = await readFile(new URL('../content/stories/maryam-head-20261213/media-manifest.json', import.meta.url));
const manifest = JSON.parse(manifestBytes);
assert(manifest.voice?.provider === 'ElevenLabs' && manifest.voice?.voiceId === 'A9ATTqUUQ6GHu0coCz8t'
  && manifest.voice?.model === 'eleven_v4', 'Approved Hamid v4 voice required');
assert(manifest.review?.readyForPublication === true && manifest.review?.basis?.trim(), 'Recording review is incomplete');
assert(manifest.page === 7 && manifest.text === MARYAM_HEAD_TEXT && manifest.file === MARYAM_HEAD_AUDIO, 'Unexpected reviewed page-7 narration');
const bytes = await readFile(new URL(`../public${MARYAM_HEAD_AUDIO}`, import.meta.url));
const sha256 = hash(bytes);
assert(bytes.length > 1000 && bytes.length < 1_000_000 && sha256 === manifest.sha256, 'Reviewed page-7 bytes changed');
const decoded = await decodeReadAlongAudio(bytes, 'audio/mpeg');
const seconds = decoded.channelData[0].length / decoded.sampleRate;
const words = readAlongWords(MARYAM_HEAD_TEXT);
assert(words.length === 7 && seconds > 1 && seconds < 29, 'Unexpected corrected narration');
const path = `stories/audio/maryam-head-20261213/page-07-head-v1-${sha256.slice(0,16)}.mp3`;
if (!process.argv.includes('--publish')) {
  console.log(JSON.stringify({ maryamHeadMedia: 'validated', page: 7, words: words.length, seconds, sha256, storyRowsModified: false }));
  process.exit(0);
}
assert(process.env.VERCEL_ENV === 'production', 'Maryam phrase media publishing requires production');
const base = String(process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY, speechKey = process.env.AZURE_SPEECH_KEY?.trim();
const region = (process.env.AZURE_SPEECH_REGION || 'eastus').trim().toLowerCase();
assert(base === 'https://uqspozzkzyytwwidojxv.supabase.co' && key && speechKey && /^[a-z0-9]+$/.test(region), 'Missing narration publishing configuration');
const publicUrl = path => `${base}/storage/v1/object/public/media/${path}`;
async function present(path) {
  const response = await fetch(publicUrl(path), { cache: 'no-store', signal: AbortSignal.timeout(20000) });
  if (response.ok) return response;
  if ([400,404].includes(response.status)) return null;
  throw Error(`Maryam media lookup failed (${response.status})`);
}
async function upload(path, body, type) {
  const data = Buffer.isBuffer(body) ? body : Buffer.from(body);
  let response = await present(path);
  if (!response) {
    const saved = await fetch(`${base}/storage/v1/object/media/${path}`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': type, 'cache-control': '31536000', 'x-upsert': 'false' }, body: data, signal: AbortSignal.timeout(30000) });
    assert(saved.ok || saved.status === 409, `Maryam media upload failed (${saved.status})`);
    response = await present(path);
  }
  assert(response && response.headers.get('content-type')?.split(';')[0] === type, 'Maryam media unavailable or wrong type');
  assert(hash(Buffer.from(await response.arrayBuffer())) === hash(data), 'Stored media differs from reviewed bytes');
  return publicUrl(path);
}
const source = await upload(path, bytes, 'audio/mpeg');
assert(source.startsWith(MARYAM_HEAD_AUDIO_PREFIX), 'Unexpected corrected audio origin');
const cachePath = `stories/read-along/timings/v1/${hash(JSON.stringify([source, words.map(word => word.text)]))}.json`;
const cached = await present(cachePath);
let timings = cached ? (await cached.json()).timings : null;
const complete = timings => Array.isArray(timings) && timings.length === words.length && timings.every((word,index) => word.index === index
  && Number.isFinite(word.start) && Number.isFinite(word.end) && word.start >= 0 && word.end > word.start
  && word.end <= seconds + .15 && (!index || word.start >= timings[index - 1].start));
if (!cached) {
  // Observed word offsets support the read-along; they are not a phonetic review.
  const result = await transcribeShortReadAlong({ bytes, type: 'audio/mpeg', text: MARYAM_HEAD_TEXT, key: speechKey, region });
  timings = alignReadAlongWords(`<p>${MARYAM_HEAD_TEXT}</p>`, result);
  assert(complete(timings), 'Corrected page-7 word alignment incomplete');
  await upload(cachePath, JSON.stringify({ timings }), 'application/json');
}
assert(complete(timings), 'Stored corrected word alignment incomplete');
const marker = { complete: true, version: 'maryam-head-20261213', slug: MARYAM_HEAD_SLUG, page: 7,
  text: MARYAM_HEAD_TEXT, voice: manifest.voice, review: manifest.review,
  audio: { file: MARYAM_HEAD_AUDIO, source, sha256, bytes: bytes.length, seconds },
  alignment: { words: words.length, alignedWords: timings.length, cache: publicUrl(cachePath), timings }, storyRowsModified: false };
const markerPath = `stories/imports/maryam-head-20261213-media-${hash(manifestBytes).slice(0,16)}.json`;
await upload(markerPath, JSON.stringify(marker), 'application/json');
console.log(JSON.stringify({ maryamHeadMedia: 'published-and-verified', page: 7, source, alignedWords: timings.length, marker: publicUrl(markerPath), storyRowsModified: false }));
