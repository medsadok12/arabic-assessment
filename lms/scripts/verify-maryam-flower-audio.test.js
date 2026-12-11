import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { MARYAM_FLOWER_AUDIO_WORDS, normalizeMaryamFlowerAudioNoun, maryamFlowerAudioLexicalProof,
  maryamFlowerAudioManifestRecords, validateMaryamFlowerAudioAssets, verifyMaryamFlowerAudioWords } from './verify-maryam-flower-audio.mjs';

const recognition = text => ({ RecognitionStatus: 'Success', NBest: [{ Lexical: text, Confidence: .95 }] });
const manifestFixture = async () => JSON.parse(await readFile(new URL('../content/stories/maryam-and-the-flower/audio-production-20261211.json', import.meta.url), 'utf8'));
const file = (key, text) => ({ key, text, file: `${key}.mp3`, url: `/audio/${key}.mp3`,
  sha256: 'a'.repeat(64), durationSeconds: 1, wav: new Uint8Array([1, 2]) });

describe('Maryam flower exact recording identity', () => {
  it('normalizes vocalization, tatweel and punctuation only', () => {
    expect(normalizeMaryamFlowerAudioNoun('  أَصِـيصٌ. ')).toBe('أصيص');
    expect(maryamFlowerAudioLexicalProof('أَصِيصٌ', recognition('أصيص.'))).toEqual({ noun: 'أصيص', confidence: .95 });
    expect(normalizeMaryamFlowerAudioNoun('قلمون')).toBe('قلمون');
    expect(normalizeMaryamFlowerAudioNoun('قلم ن')).toBe('قلم ن');
  });
  it.each(Object.entries(MARYAM_FLOWER_AUDIO_WORDS))('accepts the exact full label for %s', (_key, text) => {
    expect(maryamFlowerAudioLexicalProof(text, recognition(text)).noun).toBe(text);
  });
  it.each([
    ['قلم', 'أقلام'], ['أقلام', 'قلم'], ['أصيص', 'أصص'], ['أصص', 'أصيص'],
    ['قلم', 'قلمون'], ['قلم', 'قلمن'], ['قلم', 'قلم ن'], ['قلم', 'قلم قلم'],
    ['قلم', 'هذا قلم'], ['أصيص', 'اصيص'], ['بذرة', 'بذره'], ['مرشة', 'مرش'],
  ])('rejects literal letter or noun changes %s → %s', (expected, actual) => {
    expect(() => maryamFlowerAudioLexicalProof(expected, recognition(actual))).toThrow('maryam_flower_audio_lexical_mismatch');
  });
  it('requires successful lexical recognition rather than display or expected text', () => {
    expect(() => maryamFlowerAudioLexicalProof('قلم', { RecognitionStatus: 'NoMatch', NBest: [{ Lexical: 'قلم' }] }))
      .toThrow('maryam_flower_audio_recognition_unavailable');
    expect(() => maryamFlowerAudioLexicalProof('قلم', { RecognitionStatus: 'Success', DisplayText: 'قلم' }))
      .toThrow('maryam_flower_audio_recognition_unavailable');
  });
  it('validates all 21 actual assets entirely offline, including separate singular pot', async () => {
    const files = await validateMaryamFlowerAudioAssets();
    expect(files.map(row => row.key)).toEqual(Object.keys(MARYAM_FLOWER_AUDIO_WORDS));
    expect(new Set(files.map(row => row.sha256)).size).toBe(21);
    expect(files.every(row => row.wav.subarray(0, 4).toString() === 'RIFF')).toBe(true);
    expect(files.find(row => row.key === 'pot').sha256).not.toBe(files.find(row => row.key === 'pots').sha256);
  });
  it('rejects duplicate hashes, changed source, incorrect mapping and arbitrary paths', async () => {
    const original = await manifestFixture();
    const changed = change => { const fixture = structuredClone(original); change(fixture); return fixture; };
    expect(() => maryamFlowerAudioManifestRecords(changed(x => { x.segmentation.segments[1].sha256 = x.segmentation.segments[0].sha256; })))
      .toThrow('maryam_flower_audio_duplicate_waveform');
    expect(() => maryamFlowerAudioManifestRecords(changed(x => { x.sourceAudioHash = '0'.repeat(64); })))
      .toThrow('maryam_flower_audio_source_hash');
    expect(() => maryamFlowerAudioManifestRecords(changed(x => { x.segmentation.segments[0].arabic = 'أقلام'; })))
      .toThrow('maryam_flower_audio_manifest_word');
    expect(() => maryamFlowerAudioManifestRecords(changed(x => { x.segmentation.segments[0].file = '../seed.mp3'; })))
      .toThrow('maryam_flower_audio_manifest_path');
    expect(() => maryamFlowerAudioManifestRecords(changed(x => { x.segmentation.separatePot.sha256 = x.segmentation.segments[19].sha256; })))
      .toThrow('maryam_flower_audio_singular_pot');
  });
  it('rejects missing assets and modified bytes before recognition', async () => {
    const manifest = await manifestFixture();
    const names = Object.keys(MARYAM_FLOWER_AUDIO_WORDS).map(key => `${key}.mp3`);
    await expect(validateMaryamFlowerAudioAssets({ manifest, listAudioFiles: async () => names.slice(1) }))
      .rejects.toThrow('maryam_flower_audio_asset_count');
    await expect(validateMaryamFlowerAudioAssets({ manifest, listAudioFiles: async () => names, loadAsset: async () => Buffer.alloc(3000) }))
      .rejects.toThrow('maryam_flower_audio_asset_hash');
  });
  it('rejects invalid or unexpectedly changed durations with injected offline decoding', async () => {
    const manifest = await manifestFixture();
    const names = Object.keys(MARYAM_FLOWER_AUDIO_WORDS).map(key => `${key}.mp3`);
    const options = { manifest, listAudioFiles: async () => names,
      loadAsset: name => readFile(new URL(`../public/story-vocabulary/maryam-flower-20261211/audio/${name}`, import.meta.url)) };
    await expect(validateMaryamFlowerAudioAssets({ ...options, decode: async () => ({ sampleRate: 16000, channelData: [new Float32Array(100)] }) }))
      .rejects.toThrow('maryam_flower_audio_asset_duration');
    await expect(validateMaryamFlowerAudioAssets({ ...options, decode: async () => ({ sampleRate: 16000, channelData: [new Float32Array(32000)] }) }))
      .rejects.toThrow('maryam_flower_audio_duration_mismatch');
  });
  it('continues after mismatch and persists all safe evidence before rejecting', async () => {
    const requests = [], logs = [], reports = [];
    const replies = ['أصص', 'قلمون', 'أقلام'];
    await expect(verifyMaryamFlowerAudioWords([file('pot', 'أصيص'), file('pencil', 'قلم'), file('pencils', 'أقلام')], {
      key: 'fixture-secret', region: 'eastus', now: () => 'fixture-time', log: value => logs.push(JSON.parse(value)),
      saveReport: async report => reports.push(report),
      request: async (url, options) => { requests.push({ url, options }); return { ok: true, status: 200, json: async () => recognition(replies.shift()) }; },
    })).rejects.toThrow('maryam_flower_audio_lexical_checks_failed_pot_pencil');
    expect(requests).toHaveLength(3);
    expect(logs.map(row => row.recognized)).toEqual(['أصص', 'قلمون', 'أقلام']);
    expect(reports).toHaveLength(1);
    expect(reports[0].summary).toEqual({ recordings: 3, matched: 1, failed: 2, passed: false });
    expect(reports[0].results.every(row => row.sha256 === 'a'.repeat(64))).toBe(true);
    expect(reports[0]).toMatchObject({ referenceTextUsed: false, recognitionHintsUsed: false, tanweenVerifiedByAsr: false, phonemesVerifiedByAsr: false });
    expect(JSON.stringify(reports)).not.toContain('fixture-secret');
    for (const { url, options } of requests) {
      expect(url).not.toContain('text=');
      expect(url).not.toContain('أصيص');
      expect(Object.keys(options.headers)).toEqual(['Ocp-Apim-Subscription-Key', 'Content-Type', 'Accept']);
      expect(options.body).toBeInstanceOf(Uint8Array);
    }
  });
  it('captures unavailable recognition and request failures without persisting provider details', async () => {
    let report; let calls = 0;
    await expect(verifyMaryamFlowerAudioWords([file('seed', 'بذرة'), file('plant', 'نبتة')], {
      key: 'fixture-only', region: 'eastus', log: () => {}, saveReport: async value => { report = value; },
      request: async () => { if (++calls === 1) throw new Error('sensitive-provider-detail'); return { ok: true, status: 200, json: async () => ({ RecognitionStatus: 'NoMatch' }) }; },
    })).rejects.toThrow('maryam_flower_audio_lexical_checks_failed_seed_plant');
    expect(report.results.map(row => row.errorCode)).toEqual(['maryam_flower_audio_request_failed', 'maryam_flower_audio_recognition_unavailable']);
    expect(JSON.stringify(report)).not.toContain('sensitive-provider-detail');
  });
  it('retries transient rate limits once and saves a successful report', async () => {
    const waits = []; let calls = 0; let saved;
    const report = await verifyMaryamFlowerAudioWords([file('pot', 'أصيص')], {
      key: 'fixture-only', region: 'eastus', log: () => {}, wait: async delay => waits.push(delay), saveReport: async value => { saved = value; },
      request: async () => ++calls === 1 ? { ok: false, status: 429, headers: { get: () => '2' } }
        : { ok: true, status: 200, json: async () => recognition('أصيص') },
    });
    expect(calls).toBe(2); expect(waits).toEqual([2000]);
    expect(saved).toBe(report); expect(report.summary.passed).toBe(true);
  });
});
