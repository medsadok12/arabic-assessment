import { createHash } from 'node:crypto';
import { htmlToText } from './html-text';
import { STORY_AUDIO_BUCKET, STORY_AUDIO_MAX_MB, normalizeStoryAudioType, storyAudioPathFromUrl } from './story-audio';
import { alignReadAlongWords, readAlongWords } from './story-read-along';
import { transcribeShortReadAlong } from './story-read-along-short';

const PREFIX = 'stories/read-along/';
const MAX_BYTES = STORY_AUDIO_MAX_MB * 1024 * 1024;
const pending = new Map();
const recent = new Map();
const retryAfter = new Map();

function missing(error) {
  return String(error?.statusCode || error?.status || '') === '404' || /not found|does not exist/i.test(error?.message || '');
}

async function readJson(admin, path) {
  const { data, error } = await admin.storage.from(STORY_AUDIO_BUCKET).download(path);
  if (error) { if (missing(error)) return null; throw new Error('read_along_storage_unavailable'); }
  if (!data) throw new Error('read_along_storage_unavailable');
  return JSON.parse(await data.text());
}

export async function getReadAlongSettings(admin, storyId) {
  const value = await readJson(admin, `${PREFIX}settings/${storyId}.json`);
  if (value === null) return { enabled: true };
  if (typeof value.enabled !== 'boolean') throw new Error('read_along_invalid_settings');
  return { enabled: value.enabled };
}

export async function saveReadAlongSettings(admin, storyId, enabled) {
  if (typeof enabled !== 'boolean') throw new Error('read_along_invalid_settings');
  const value = { enabled };
  const { error } = await admin.storage.from(STORY_AUDIO_BUCKET).upload(
    `${PREFIX}settings/${storyId}.json`, JSON.stringify(value),
    { contentType: 'application/json', upsert: true, cacheControl: '0' },
  );
  if (error) throw new Error('read_along_settings_save_failed');
  return value;
}

export function readAlongCacheKey(source, html) {
  return createHash('sha256').update(JSON.stringify([source, readAlongWords(htmlToText(html)).map(w => w.text)])).digest('hex');
}

function validTimings(list, count) {
  let previousStart = -1, previousIndex = -1;
  return Array.isArray(list) && list.length > 0 && list.every(t => {
    const valid = Number.isInteger(t.index) && t.index > previousIndex && t.index < count
      && Number.isFinite(t.start) && Number.isFinite(t.end) && t.start >= 0
      && t.end > t.start && t.start >= previousStart;
    previousStart = t.start; previousIndex = t.index;
    return valid;
  });
}

async function boundedAudio(response) {
  if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error('read_along_audio_too_large');
  const chunks = [];
  let length = 0;
  const reader = response.body.getReader();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_BYTES) { await reader.cancel(); throw new Error('read_along_audio_too_large'); }
      chunks.push(Buffer.from(value));
    }
  } finally { reader.releaseLock(); }
  if (!length) throw new Error('read_along_empty_audio');
  return Buffer.concat(chunks, length);
}

export async function transcribeReadAlong(source, text) {
  // Source is taken from the authorized story, never from the request body.
  if (!storyAudioPathFromUrl(source)) throw new Error('read_along_invalid_audio');
  const key = process.env.AZURE_SPEECH_KEY?.trim();
  const region = (process.env.AZURE_SPEECH_REGION || 'eastus').trim().toLowerCase();
  if (!key || !/^[a-z0-9]+$/.test(region)) throw new Error('read_along_not_configured');
  const audio = await fetch(source, { redirect: 'error', signal: AbortSignal.timeout(10000) });
  if (!audio.ok) throw new Error('read_along_audio_unavailable');
  const type = normalizeStoryAudioType(audio.headers.get('content-type'), new URL(source).pathname);
  if (!type) throw new Error('read_along_audio_format');
  const bytes = await boundedAudio(audio);
  const form = new FormData();
  form.append('audio', new Blob([bytes], { type }), 'story-audio');
  form.append('definition', JSON.stringify({ locales: ['ar-SA'], wordLevelTimestampsEnabled: true }));
  try {
    const result = await fetch(`https://${region}.api.cognitive.microsoft.com/speechtotext/transcriptions:transcribe?api-version=2024-11-15`, {
      method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': key }, body: form,
      signal: AbortSignal.timeout(20000),
    });
    if (result.ok) return await result.json();
    if (![400, 403, 404, 429].includes(result.status)) throw new Error(`read_along_speech_${result.status}`);
  } catch (error) {
    if (!['TimeoutError', 'AbortError'].includes(error?.name)) throw error;
  }
  // Free-tier Speech resources do not expose fast transcription. For short
  // recordings, request actual word offsets from the same original waveform.
  return transcribeShortReadAlong({ bytes, type, text, key, region });
}

export async function getPageReadAlong(admin, { source, html }) {
  const key = readAlongCacheKey(source, html);
  const count = readAlongWords(htmlToText(html)).length;
  if (!count || count > 600 || !source) return [];
  if (recent.has(key)) return recent.get(key);
  const path = `${PREFIX}timings/v1/${key}.json`;
  const cached = await readJson(admin, path);
  if (cached && validTimings(cached.timings, count)) {
    recent.set(key, cached.timings);
    if (recent.size > 100) recent.delete(recent.keys().next().value);
    return cached.timings;
  }
  if ((retryAfter.get(key) || 0) > Date.now()) return [];
  if (pending.has(key)) return pending.get(key);
  const work = (async () => {
    try {
      const result = await transcribeReadAlong(source, htmlToText(html));
      const timings = alignReadAlongWords(html, result);
      if (!validTimings(timings, count)) throw new Error('read_along_alignment_unavailable');
      const { error } = await admin.storage.from(STORY_AUDIO_BUCKET).upload(path, JSON.stringify({ timings }), {
        contentType: 'application/json', upsert: true, cacheControl: '31536000',
      });
      if (error) throw new Error('read_along_cache_save_failed');
      recent.set(key, timings);
      if (recent.size > 100) recent.delete(recent.keys().next().value);
      return timings;
    } catch (error) {
      retryAfter.set(key, Date.now() + 60_000);
      if (retryAfter.size > 200) retryAfter.delete(retryAfter.keys().next().value);
      // Keep transcripts, file URLs and provider credentials out of logs.
      console.warn('[story-read-along]', /^(?:read_along|short)_[a-z0-9_]+$/.test(error?.message || '') ? error.message : 'read_along_unavailable');
      return [];
    } finally { pending.delete(key); }
  })();
  pending.set(key, work);
  return work;
}

export function resetReadAlongCache() { recent.clear(); pending.clear(); retryAfter.clear(); }
