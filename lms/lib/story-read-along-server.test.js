import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getPageReadAlong, getReadAlongSettings, readAlongCacheKey, resetReadAlongCache, saveReadAlongSettings, transcribeReadAlong } from './story-read-along-server';
import { readAlongPcmToWav } from './story-read-along-short';

const source = 'https://example.supabase.co/storage/v1/object/public/media/stories/audio/example.mp3';
const html = '<p>أَنا أَعيشُ مَعَ عائِلَتي.</p>';
const words = ['أنا', 'أعيش', 'مع', 'عائلتي'];
const speech = { phrases: [{ words: words.map((text, i) => ({ text, offsetMilliseconds: 200 + i * 500, durationMilliseconds: 300 })) }] };
function storage(values = new Map()) {
  const download = vi.fn(async path => values.has(path)
    ? { data: new Blob([JSON.stringify(values.get(path))]), error: null }
    : { data: null, error: { statusCode: '404', message: 'Object not found' } });
  const upload = vi.fn(async (path, value) => { values.set(path, JSON.parse(value)); return { error: null }; });
  return { admin: { storage: { from: () => ({ download, upload }) } }, download, upload, values };
}

beforeEach(() => {
  resetReadAlongCache();
  vi.unstubAllGlobals();
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('AZURE_SPEECH_KEY', 'test-key');
  vi.stubEnv('AZURE_SPEECH_REGION', 'eastus');
});

describe('read-along storage and actual recording alignment', () => {
  it('defaults only missing settings to enabled, and persists off/on independently of recordings', async () => {
    const s = storage();
    expect(await getReadAlongSettings(s.admin, 'story')).toEqual({ enabled: true });
    await saveReadAlongSettings(s.admin, 'story', false);
    expect(await getReadAlongSettings(s.admin, 'story')).toEqual({ enabled: false });
    await saveReadAlongSettings(s.admin, 'story', true);
    expect(await getReadAlongSettings(s.admin, 'story')).toEqual({ enabled: true });
    expect(s.upload.mock.calls.every(([path]) => path === 'stories/read-along/settings/story.json')).toBe(true);
  });

  it('does not turn a failed settings read into enabled', async () => {
    const admin = { storage: { from: () => ({ download: async () => ({ error: { statusCode: '503', message: 'Unavailable' } }) }) } };
    await expect(getReadAlongSettings(admin, 'story')).rejects.toThrow('storage_unavailable');
  });

  it('uses a different cache for changed wording or a replaced recording', () => {
    expect(readAlongCacheKey(source, html)).not.toBe(readAlongCacheKey(source + '?v=2', html));
    expect(readAlongCacheKey(source, html)).not.toBe(readAlongCacheKey(source, '<p>أنا أحب عائلتي.</p>'));
  });

  it('transcribes the existing audio once and caches actual word offsets without storing transcript text', async () => {
    const s = storage();
    const fetcher = vi.fn(async url => url === source
      ? new Response(new Uint8Array([1, 2, 3]), { headers: { 'Content-Type': 'audio/mpeg' } })
      : new Response(JSON.stringify(speech), { headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetcher);
    const result = await getPageReadAlong(s.admin, { source, html });
    expect(result).toHaveLength(4);
    expect(result[1]).toEqual({ index: 1, start: .7, end: 1 });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[1][1].body.get('audio')).toBeInstanceOf(Blob);
    const uploaded = s.upload.mock.calls[0][1];
    expect(uploaded).not.toContain('عائلتي');
    expect(await getPageReadAlong(s.admin, { source, html })).toEqual(result);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('never sends an arbitrary external URL to fetch or the speech provider', async () => {
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
    await expect(transcribeReadAlong('https://evil.test/secret.mp3')).rejects.toThrow('invalid_audio');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('falls back to real word offsets when fast transcription is unavailable on the resource tier', async () => {
    const s = storage();
    const wav = readAlongPcmToWav([new Float32Array(32000)], 16000);
    const fetcher = vi.fn(async url => {
      if (url === source) return new Response(wav, { headers: { 'Content-Type': 'audio/wav' } });
      if (url.includes('transcriptions:transcribe')) return new Response('Tier unavailable', { status: 403 });
      return new Response(JSON.stringify({ RecognitionStatus: 'Success', NBest: [{ Words: words.map((Word, i) => ({ Word, Offset: (200 + i * 500) * 10000, Duration: 3000000 })) }] }));
    });
    vi.stubGlobal('fetch', fetcher);
    const timings = await getPageReadAlong(s.admin, { source, html });
    expect(timings).toHaveLength(4);
    expect(timings[1]).toEqual({ index: 1, start: .7, end: 1 });
    expect(fetcher).toHaveBeenCalledTimes(3);
    const request = fetcher.mock.calls[2][1];
    const assessment = JSON.parse(Buffer.from(request.headers['Pronunciation-Assessment'], 'base64').toString('utf8'));
    expect(assessment.ReferenceText).toContain('أَعيشُ');
    expect(request.body.subarray(0, 4).toString()).toBe('RIFF');
  });

  it('leaves playback untouched and backs off rather than inventing timings on provider failure', async () => {
    const s = storage();
    const fetcher = vi.fn(async url => url === source
      ? new Response(new Uint8Array([1]), { headers: { 'Content-Type': 'audio/mpeg' } })
      : new Response('Unavailable', { status: 503 }));
    vi.stubGlobal('fetch', fetcher);
    expect(await getPageReadAlong(s.admin, { source, html })).toEqual([]);
    expect(await getPageReadAlong(s.admin, { source, html })).toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(s.upload).not.toHaveBeenCalled();
  });
});
