import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { MARYAM_FLOWER_AUDIO_WORDS, normalizeMaryamFlowerAudioNoun, maryamFlowerAudioLexicalProof,
  maryamFlowerAudioManifestRecords, validateMaryamFlowerApprovedProofs, validateMaryamFlowerAudioAssets, verifyMaryamFlowerAudioWords } from './verify-maryam-flower-audio.mjs';

const recognition = text => ({ RecognitionStatus: 'Success', NBest: [{ Lexical: text, Confidence: .95 }] });
const manifestFixture = async () => JSON.parse(await readFile(new URL('../content/stories/maryam-and-the-flower/audio-production-20261211.json', import.meta.url), 'utf8'));
const file = (key, text) => ({ key, text, file: `${key}.mp3`, url: `/audio/${key}.mp3`,
  sha256: 'a'.repeat(64), durationSeconds: 1, wav: new Uint8Array([1, 2]) });
const assetNames = manifest => [...new Set([...manifest.segmentation.segments.map(row => row.file),
  manifest.segmentation.separatePot.file, ...(manifest.replacements || []).map(row => row.file)])];
const approvedProof = target => ({ key: target.key, expected: target.text, recognized: target.text,
  sha256: target.sha256, provider: 'ElevenLabs Scribe', date: '2026-12-11T12:00:00Z',
  sourceUri: '/audio/asr-pot-check.json', confidence: null });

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
  it('validates all active actual assets entirely offline, including separate singular pot', async () => {
    const manifest = await manifestFixture();
    const keys = Object.keys(MARYAM_FLOWER_AUDIO_WORDS).filter(key => !(manifest.excludedKeys || []).includes(key));
    const files = await validateMaryamFlowerAudioAssets();
    expect(files.map(row => row.key)).toEqual(keys);
    expect(new Set(files.map(row => row.sha256)).size).toBe(keys.length);
    expect(files.every(row => row.wav.subarray(0, 4).toString() === 'RIFF')).toBe(true);
    expect(files.find(row => row.key === 'pot').sha256).not.toBe(manifest.segmentation.segments.find(row => row.id === 'pots').sha256);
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
    const names = assetNames(manifest);
    await expect(validateMaryamFlowerAudioAssets({ manifest, listAudioFiles: async () => names.slice(1) }))
      .rejects.toThrow('maryam_flower_audio_asset_count');
    await expect(validateMaryamFlowerAudioAssets({ manifest, listAudioFiles: async () => names, loadAsset: async () => Buffer.alloc(3000) }))
      .rejects.toThrow('maryam_flower_audio_asset_hash');
  });
  it('rejects invalid or unexpectedly changed durations with injected offline decoding', async () => {
    const manifest = await manifestFixture();
    const names = assetNames(manifest);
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
  it('supports only the explicit plural replacement and preserves original segmentation', async () => {
    const manifest = await manifestFixture();
    delete manifest.excludedKeys;
    const original = structuredClone(manifest.segmentation.segments);
    manifest.replacements = [{ key: 'pots', word: 'أُصُصٌ', file: 'pots-v2.mp3', sha256: 'b'.repeat(64),
      decodedDurationSeconds: .85, source: { file: 'batch-variant-a.mp3',
        sha256: '65f898129395023c121c52eb70d7bf8f65c594e40686bfb94c7ad261c8e08fdb', startSeconds: 23.03, endSeconds: 23.88 } }];
    const records = maryamFlowerAudioManifestRecords(manifest);
    expect(records).toHaveLength(21);
    expect(records.find(row => row.key === 'pots')).toMatchObject({ file: 'pots-v2.mp3', sha256: 'b'.repeat(64), expectedDurationSeconds: .85 });
    expect(manifest.segmentation.segments).toEqual(original);
    manifest.replacements[0].source.sha256 = '0'.repeat(64);
    expect(() => maryamFlowerAudioManifestRecords(manifest)).toThrow('maryam_flower_audio_replacement_source');
  });
  it('rejects stale hashes, missing provenance and incorrect cached nouns', () => {
    const target = file('pot', 'أصيص');
    const check = proof => validateMaryamFlowerApprovedProofs({ schemaVersion: 1, proofs: [proof] }, [target]);
    expect(check(approvedProof(target)).get('pot').recognized).toBe('أصيص');
    expect(() => check({ ...approvedProof(target), sha256: 'b'.repeat(64) })).toThrow('maryam_flower_audio_approved_proof_binding');
    expect(() => check({ ...approvedProof(target), recognized: 'قصيص' })).toThrow('maryam_flower_audio_approved_proof_lexical_mismatch');
    expect(() => check({ ...approvedProof(target), sourceUri: '' })).toThrow('maryam_flower_audio_approved_proof_provenance');
    expect(() => check({ ...approvedProof(target), date: '' })).toThrow('maryam_flower_audio_approved_proof_provenance');
  });
  it('uses exact hash-bound cached proofs and recognizes only the uncached replacement', async () => {
    const pot = file('pot', 'أصيص'); pot.approvedProof = approvedProof(pot);
    const pots = { ...file('pots', 'أصص'), file: 'pots-v2.mp3', sha256: 'b'.repeat(64) };
    let calls = 0;
    const report = await verifyMaryamFlowerAudioWords([pot, pots], { key: 'fixture', region: 'eastus', log: () => {},
      saveReport: async () => {}, request: async (_url, options) => {
        calls += 1; expect(options.body).toBe(pots.wav);
        return { ok: true, status: 200, json: async () => recognition('أصص') };
      } });
    expect(calls).toBe(1);
    expect(report.results.map(row => row.proofSource.type)).toEqual(['approved-cached', 'reference-free-asr']);
    expect(report.summary).toEqual({ recordings: 2, matched: 2, failed: 0, passed: true });
  });
  it('excludes only explicit unused plural pots while preserving its original record and asset validation', async () => {
    const manifest = await manifestFixture();
    manifest.excludedKeys = ['pots'];
    delete manifest.replacements;
    const original = structuredClone(manifest.segmentation.segments);
    const records = maryamFlowerAudioManifestRecords(manifest);
    expect(records).toHaveLength(20);
    expect(records.some(row => row.key === 'pots')).toBe(false);
    expect(records.find(row => row.key === 'pot').text).toBe('أصيص');
    expect(manifest.segmentation.segments).toEqual(original);
    const archived = manifest.segmentation.segments.find(row => row.id === 'pots');
    await expect(validateMaryamFlowerAudioAssets({ manifest, approvedProofs: null,
      listAudioFiles: async () => assetNames(manifest), loadAsset: async name => name === archived.file
        ? Buffer.alloc(3000) : readFile(new URL(`../public/story-vocabulary/maryam-flower-20261211/audio/${name}`, import.meta.url)) }))
      .rejects.toThrow('maryam_flower_audio_asset_hash');
    manifest.excludedKeys = ['pot'];
    expect(() => maryamFlowerAudioManifestRecords(manifest)).toThrow('maryam_flower_audio_excluded_keys');
  });
  it('validates the final 20 approved real proofs with zero recognition requests', async () => {
    const files = await validateMaryamFlowerAudioAssets();
    expect(files).toHaveLength(20);
    expect(files.every(row => row.approvedProof?.sha256 === row.sha256)).toBe(true);
    let calls = 0;
    const report = await verifyMaryamFlowerAudioWords(files, { log: () => {}, saveReport: async () => {},
      request: async () => { calls += 1; throw new Error('unexpected_request'); } });
    expect(calls).toBe(0);
    expect(report.summary).toEqual({ recordings: 20, matched: 20, failed: 0, passed: true });
    expect(report.results.every(row => row.proofSource.type === 'approved-cached')).toBe(true);
    expect(report.results.some(row => row.key === 'pots')).toBe(false);
    expect(report.tanweenVerifiedByAsr).toBe(false);
  });
});
