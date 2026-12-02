// إضافة تسجيلات قابلة للاستبدال إلى القصة الموجودة، لا إنشاء قارئ أو أزرار بديلة.
// علامة إتمام مستقلة تمنع إعادة إضافة الصوت إذا استبدله المعلم أو أزاله لاحقًا.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { htmlToText } from '../lib/html-text.js';
import { alignReadAlongWords, readAlongWords } from '../lib/story-read-along.js';
import { decodeReadAlongAudio, transcribeShortReadAlong } from '../lib/story-read-along-short.js';

const ID = '2eddc112-d20f-4182-95cb-7eaecd719860';
const SLUG = 'where-is-the-red-ball';
const MARKER = `stories/imports/${ID}-narration-v1.json`;
const VOICE = { name: 'ar-SA-ZariyahNeural', rate: '-8%', pitch: '+0%' };
const hash = value => createHash('sha256').update(value).digest('hex');
const assert = (value, message) => { if (!value) throw new Error(message); };
const escapeXml = value => String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[character]));

if (!process.argv.includes('--publish')) {
  const manifest = JSON.parse(await readFile(new URL('../content/stories/where-is-the-red-ball/story.json', import.meta.url), 'utf8'));
  assert(manifest.slug === SLUG && manifest.pages.length === 8, 'Unexpected story manifest');
  console.log(JSON.stringify({ valid: true, pages: 8, voice: VOICE.name, recordedAudio: true, automaticFlip: 'existing-reader' }));
  process.exit(0);
}
if (process.env.VERCEL_ENV !== 'production') {
  console.log('Story narration import skipped outside production');
  process.exit(0);
}

const base = String(process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
assert(base === 'https://uqspozzkzyytwwidojxv.supabase.co' && serviceKey, 'Missing story narration storage configuration');
const publicUrl = path => `${base}/storage/v1/object/public/media/${path}`;
const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };

async function optionalFile(path) {
  const response = await fetch(publicUrl(path), { signal: AbortSignal.timeout(15_000) });
  if (response.ok) return response;
  // الملفات العامة غير الموجودة قد تُرجع 400 أو 404 من Storage.
  if ([400, 404].includes(response.status)) return null;
  throw new Error(`Story narration storage read failed (${response.status})`);
}

const done = await optionalFile(MARKER);
if (done) {
  assert((await done.json()).complete === true, 'Invalid story narration completion marker');
  console.log(JSON.stringify({ storyNarration: 'already-complete', pages: 8 }));
  process.exit(0);
}

async function api(path, options = {}) {
  const response = await fetch(`${base}${path}`, { ...options, headers: { ...headers, ...options.headers }, signal: AbortSignal.timeout(30_000) });
  assert(response.ok, `Story narration database request failed (${response.status})`);
  return response.json();
}

async function currentStory() {
  const list = await api(`/rest/v1/stories?id=eq.${ID}&select=id,slug,content,page_audio,updated_at`);
  assert(list.length === 1 && list[0].slug === SLUG, 'Target story is unavailable');
  return list[0];
}

async function upload(path, bytes, type) {
  const present = await optionalFile(path);
  if (!present) {
    const response = await fetch(`${base}/storage/v1/object/media/${path}`, {
      method: 'POST', headers: { ...headers, 'Content-Type': type, 'cache-control': '31536000', 'x-upsert': 'false' },
      body: bytes, signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) assert(await optionalFile(path), `Story narration upload failed (${response.status})`);
  }
  const check = await optionalFile(path);
  assert(check && check.headers.get('content-type')?.split(';')[0] === type, 'Stored narration asset is unavailable');
  return check;
}

const original = await currentStory();
const pages = original.content.split('<!-- PAGE -->').map(page => page.trim()).filter(Boolean);
assert(pages.length === 8, 'The story page count changed');
const audio = Array.from({ length: 8 }, (_, index) => original.page_audio?.[index] || null);
const speechKey = process.env.AZURE_SPEECH_KEY?.trim();
const region = (process.env.AZURE_SPEECH_REGION || 'eastus').trim().toLowerCase();
assert(speechKey && /^[a-z0-9]+$/.test(region), 'Missing configured story narration voice');

for (let index = 0; index < pages.length; index++) {
  if (audio[index]) continue; // لا نستبدل تسجيلًا سبق أن وضعه المعلم.
  const text = htmlToText(pages[index]);
  assert(text && text.length < 1200, 'Story narration text is outside the expected range');
  const fingerprint = hash(JSON.stringify([text, VOICE, 'riff-16khz-16bit-mono-pcm'])).slice(0, 20);
  const path = `stories/audio/${ID}-p${index + 1}-narration-v1-${fingerprint}.wav`;
  let stored = await optionalFile(path);
  if (!stored) {
    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ar-SA"><voice name="${VOICE.name}"><prosody rate="${VOICE.rate}" pitch="${VOICE.pitch}">${escapeXml(text)}</prosody></voice></speak>`;
    const response = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': speechKey, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'riff-16khz-16bit-mono-pcm', 'User-Agent': 'aarem-story-narration' },
      body: ssml, signal: AbortSignal.timeout(30_000),
    });
    assert(response.ok, `Story narration synthesis failed (${response.status}), page ${index + 1}`);
    const generated = Buffer.from(await response.arrayBuffer());
    assert(generated.length > 1000 && generated.length < 2_000_000, 'Invalid generated narration size');
    stored = await upload(path, generated, 'audio/wav');
  }
  // نراجع الموجة المحفوظة نفسها، بما فيها حالة رفع متزامن، لا نسخة توليد أخرى.
  const bytes = Buffer.from(await stored.arrayBuffer());
  const decoded = await decodeReadAlongAudio(bytes, 'audio/wav');
  const duration = decoded.channelData[0].length / decoded.sampleRate;
  assert(duration > 1 && duration <= 29, 'Unexpected story narration duration');
  const source = publicUrl(path);
  const words = readAlongWords(text);
  const cacheKey = hash(JSON.stringify([source, words.map(word => word.text)]));
  const timingPath = `stories/read-along/timings/v1/${cacheKey}.json`;
  if (!(await optionalFile(timingPath))) {
    const result = await transcribeShortReadAlong({ bytes, type: 'audio/wav', text, key: speechKey, region });
    const timings = alignReadAlongWords(pages[index], result);
    assert(timings.length >= Math.ceil(words.length * .8), `Narration word alignment failed, page ${index + 1}`);
    await upload(timingPath, JSON.stringify({ timings }), 'application/json');
    console.log(JSON.stringify({ storyNarrationPage: index + 1, seconds: Math.round(duration * 100) / 100, alignedWords: timings.length, words: words.length }));
  }
  audio[index] = source;
}

// نعيد القراءة قبل الحفظ كي يبقى أي تسجيل أضافه المعلم أثناء التوليد.
const latest = await currentStory();
assert(latest.content === original.content, 'Story text changed while generating narration');
const merged = audio.map((url, index) => latest.page_audio?.[index] || url);
assert(merged.length === 8 && merged.every(Boolean), 'Some story pages still lack narration');
const changed = await api(`/rest/v1/stories?id=eq.${ID}&updated_at=eq.${encodeURIComponent(latest.updated_at)}`, {
  method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
  body: JSON.stringify({ page_audio: merged, updated_at: new Date().toISOString() }),
});
assert(changed.length === 1, 'Story changed during narration save; no recordings overwritten');
const verified = await currentStory();
assert(JSON.stringify(verified.page_audio) === JSON.stringify(merged), 'Story narration save could not be verified');
await upload(MARKER, JSON.stringify({ complete: true, storyId: ID, pages: 8, voice: VOICE, completedAt: new Date().toISOString() }), 'application/json');
console.log(JSON.stringify({ storyNarration: 'published', pages: 8, editable: true, existingReaderControls: true }));
